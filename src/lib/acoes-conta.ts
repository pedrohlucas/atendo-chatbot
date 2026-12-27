"use server";

// Ações de conta que rodam no servidor: criar conta, entrar, sair e carregar
// os dados de quem está logado. O navegador nunca fala direto com o banco.

import { cookies } from "next/headers";
import type { AuthError, User } from "@supabase/supabase-js";
import { db } from "@/db";
import { negocios } from "@/db/schema";
import { dadosDoPainel, negocioDoUsuario, usuarioLogado, type DadosPainel } from "@/db/painel";
import { aparelhoConhecido, lembrarAparelho } from "@/lib/aparelho";
import { COOKIE_SEGURO, DEMO_COOKIE, supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/site";
import { dentroDoLimite, ipDoVisitante } from "@/lib/limite";
import { cabe } from "@/lib/tamanho";

const DEVAGAR: Falha = { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." };
const textoOu = (v: unknown) => (typeof v === "string" ? v : "");
import type { Account, KnowledgeBase } from "@/lib/types";

export type ContaServidor = Account & { businessName: string; painel: DadosPainel };

type Falha = { ok: false; erro: string };

const SEM_SUPABASE: Falha = {
  ok: false,
  erro: "O login ainda não está configurado neste ambiente. Use a clínica de exemplo por enquanto.",
};

// Mensagens que a pessoa entende, a partir dos códigos de erro do Supabase.
function traduz(e: AuthError): string {
  switch (e.code) {
    case "invalid_credentials":
      return "E-mail ou senha incorretos.";
    case "email_not_confirmed":
      return "Falta confirmar o seu e-mail. Digite o código que enviamos para a sua caixa de entrada.";
    case "otp_expired":
      return "Esse código expirou ou não confere. Confira os números ou peça um código novo.";
    case "user_already_exists":
    case "email_exists":
      return "Já existe uma conta com esse e-mail. Entre com a sua senha.";
    case "same_password":
      return "A senha nova precisa ser diferente da atual.";
    case "weak_password":
      return "Essa senha é fraca. Use pelo menos 8 caracteres, misturando letras e números.";
    case "email_address_invalid":
      return "Esse e-mail não parece válido. Confira se está digitado certo.";
    case "over_email_send_rate_limit":
      return "Acabamos de mandar um e-mail. Espere um minuto antes de pedir outro.";
    case "over_request_rate_limit":
      return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
    default:
      return "Não foi possível concluir agora. Tente de novo em instantes.";
  }
}

// Endereço deste site para os links dos e-mails: fixo, nunca do cabeçalho Host.
const origem = async () => siteUrl();

async function saiDoExemplo() {
  (await cookies()).delete(DEMO_COOKIE);
}

// Monta a conta do painel: dados da pessoa, do negócio e tudo o que o painel mostra.
async function carregar(user: User): Promise<ContaServidor> {
  const meta = user.user_metadata as { name?: string };
  const negocio = await negocioDoUsuario(user);
  return {
    name: meta.name ?? "",
    email: user.email ?? "",
    businessName: negocio.nome,
    painel: await dadosDoPainel(negocio),
  };
}

export async function minhaConta(): Promise<ContaServidor | null> {
  if (!supabaseConfigurado) return null;
  const user = await usuarioLogado();
  return user ? carregar(user) : null;
}

// ---- Código por e-mail -------------------------------------------------------

type PedeCodigo = { ok: true; codigo: true };
const CODIGO: PedeCodigo = { ok: true, codigo: true };
const limpaEmail = (v: unknown) => textoOu(v).trim().toLowerCase().slice(0, 200);

// Manda um código de acesso para o e-mail (modelo "Magic Link" do Supabase).
// Conta ainda não confirmada recebe de novo o e-mail de confirmação, que
// também traz o código.
// "pedidoAgora": a pessoa clicou em "mandar outro". Fora isso, se o Supabase
// acabou de mandar um código (limite de 1 por minuto), o anterior ainda vale.
async function enviarCodigo(email: string, pedidoAgora = false): Promise<PedeCodigo | Falha> {
  if (!(await dentroDoLimite(`codigo:enviar:${email}`, 6, 3600))) return DEVAGAR;
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (!error) return CODIGO;
  if (error.code === "over_email_send_rate_limit" && !pedidoAgora) return CODIGO;
  if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") return { ok: false, erro: traduz(error) };
  const reenvio = await supabase.auth.resend({ type: "signup", email });
  if (!reenvio.error) return CODIGO;
  console.error("[codigo]", error.code, reenvio.error.code);
  return { ok: false, erro: traduz(reenvio.error) };
}

export async function reenviarCodigo(email: string): Promise<PedeCodigo | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const limpo = limpaEmail(email);
  if (!limpo.includes("@")) return { ok: false, erro: "Esse e-mail não parece válido. Confira se está digitado certo." };
  if (!(await dentroDoLimite(`codigo:ip:${await ipDoVisitante()}`, 20, 3600))) return DEVAGAR;
  return enviarCodigo(limpo, true);
}

// Confere o código. Deu certo: abre a sessão e este navegador vira conhecido.
export async function confirmarCodigo(email: string, codigo: string): Promise<{ ok: true; conta: ContaServidor } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const limpo = limpaEmail(email);
  const token = textoOu(codigo).replace(/\D/g, "");
  if (token.length < 6 || token.length > 10) return { ok: false, erro: "Digite o código de números que chegou no seu e-mail." };
  // Contra tentar códigos em série: 8 tentativas a cada 15 min por e-mail.
  if (!(await dentroDoLimite(`codigo:conferir:${limpo}`, 8, 900)) || !(await dentroDoLimite(`codigo:ip:${await ipDoVisitante()}`, 40, 900))) return DEVAGAR;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.verifyOtp({ email: limpo, token, type: "email" });
  if (error || !data.user) return { ok: false, erro: error ? traduz(error) : "Esse código expirou ou não confere. Confira os números ou peça um código novo." };
  await lembrarAparelho(data.user.id);
  await saiDoExemplo();
  return { ok: true, conta: await carregar(data.user) };
}

export async function criarConta(input: {
  name: string;
  email: string;
  password: string;
  businessName: string;
  knowledge?: KnowledgeBase;
}): Promise<PedeCodigo | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const name = textoOu(input?.name).trim().slice(0, 120);
  const businessName = textoOu(input?.businessName).trim().slice(0, 120);
  const email = textoOu(input?.email).trim().toLowerCase().slice(0, 200);
  const password = textoOu(input?.password);
  if (!name || !businessName || !email) return { ok: false, erro: "Preencha nome, negócio e e-mail." };
  if (password.length < 8) return { ok: false, erro: "A senha precisa de pelo menos 8 caracteres." };
  if (password.length > 72) return { ok: false, erro: "A senha pode ter no máximo 72 caracteres." };
  const knowledge = input?.knowledge && typeof input.knowledge === "object" && cabe(input.knowledge) ? input.knowledge : undefined;
  // Contra robôs criando contas em série: 5 cadastros por hora por IP.
  if (!(await dentroDoLimite(`cadastro:${await ipDoVisitante()}`, 5, 3600))) return DEVAGAR;

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, businessName },
      emailRedirectTo: `${await origem()}/auth/callback?next=/painel`,
    },
  });
  if (error) return { ok: false, erro: traduz(error) };
  // Com confirmação de e-mail ligada, o Supabase não revela se o e-mail já
  // existe: devolve um usuário sem identidades. É o sinal de conta repetida.
  if (!data.user || data.user.identities?.length === 0) {
    return { ok: false, erro: "Já existe uma conta com esse e-mail. Entre com a sua senha." };
  }

  // O que veio do pré-cadastro da landing fica guardado já no cadastro.
  await db()
    .insert(negocios)
    .values({
      donoId: data.user.id,
      nome: businessName,
      conhecimento: knowledge ? { ...knowledge, businessName } : null,
    })
    .onConflictDoNothing();

  await saiDoExemplo();
  // Com "Confirm email" ligado no Supabase, ele mesmo já mandou o e-mail com o
  // código. Desligado, a conta já nasce logada: fecha essa sessão e manda o
  // código, porque o e-mail ainda não foi provado.
  if (!data.session) return CODIGO;
  await supabase.auth.signOut({ scope: "local" });
  return enviarCodigo(email);
}

export async function entrar(email: string, password: string): Promise<{ ok: true; conta: ContaServidor } | PedeCodigo | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const limpo = textoOu(email).trim().toLowerCase().slice(0, 200);
  // Contra adivinhar senha: 8 tentativas a cada 15 min por e-mail e 30 por IP.
  const ip = await ipDoVisitante();
  if (!(await dentroDoLimite(`login:email:${limpo}`, 8, 900)) || !(await dentroDoLimite(`login:ip:${ip}`, 30, 900))) return DEVAGAR;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: limpo, password: textoOu(password).slice(0, 200) });
  if (error?.code === "email_not_confirmed") return enviarCodigo(limpo);
  if (error || !data.user) return { ok: false, erro: error ? traduz(error) : "E-mail ou senha incorretos." };
  // Navegador novo: a senha está certa, mas falta o código do e-mail.
  if (!(await aparelhoConhecido(data.user.id))) {
    await supabase.auth.signOut({ scope: "local" });
    return enviarCodigo(limpo);
  }
  await saiDoExemplo();
  return { ok: true, conta: await carregar(data.user) };
}

export async function sair() {
  await saiDoExemplo();
  if (!supabaseConfigurado) return;
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
}

// A clínica de exemplo não tem conta: um cookie libera o painel com dados de mentira.
export async function entrarNoExemplo() {
  (await cookies()).set(DEMO_COOKIE, "1", { ...COOKIE_SEGURO, maxAge: 60 * 60 * 24 * 30 });
}

export async function atualizarNome(name: string): Promise<{ ok: true } | Falha> {
  if (!supabaseConfigurado) return { ok: true };
  if (!(await usuarioLogado())) return { ok: true }; // clínica de exemplo: fica só no navegador
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.updateUser({ data: { name: textoOu(name).trim().slice(0, 120) } });
  return error ? { ok: false, erro: traduz(error) } : { ok: true };
}

// ---- Esqueci minha senha -----------------------------------------------------

// Manda o link para criar uma senha nova. A resposta é sempre a mesma, exista
// ou não a conta, para ninguém usar esta tela para descobrir e-mails cadastrados.
export async function pedirNovaSenha(email: string): Promise<{ ok: true } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const limpo = textoOu(email).trim().toLowerCase().slice(0, 200);
  if (!limpo.includes("@")) return { ok: false, erro: "Esse e-mail não parece válido. Confira se está digitado certo." };
  // Para ninguém encher a caixa de alguém de e-mails: 3 por hora por e-mail, 10 por IP.
  if (!(await dentroDoLimite(`senha:email:${limpo}`, 3, 3600)) || !(await dentroDoLimite(`senha:ip:${await ipDoVisitante()}`, 10, 3600))) return DEVAGAR;
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.resetPasswordForEmail(limpo, {
    redirectTo: `${await origem()}/auth/callback?next=/nova-senha`,
  });
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") return { ok: false, erro: traduz(error) };
  if (error) console.error("[senha]", error.code, error.message);
  return { ok: true };
}

// Grava a senha nova de quem chegou pelo link do e-mail (o link já abriu a sessão).
export async function definirNovaSenha(password: string): Promise<{ ok: true; conta: ContaServidor } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  if (typeof password !== "string" || password.length < 8) return { ok: false, erro: "A senha precisa de pelo menos 8 caracteres." };
  if (password.length > 72) return { ok: false, erro: "A senha pode ter no máximo 72 caracteres." };
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, erro: "Esse link expirou ou já foi usado. Peça um link novo." };
  const { data: atualizado, error } = await supabase.auth.updateUser({ password });
  if (error || !atualizado.user) return { ok: false, erro: error ? traduz(error) : "Não foi possível concluir agora. Tente de novo em instantes." };
  await saiDoExemplo();
  return { ok: true, conta: await carregar(atualizado.user) };
}

// ---- Entrar com Google -------------------------------------------------------

// Devolve o endereço do Google para onde o navegador deve ir.
export async function entrarComGoogle(): Promise<{ ok: true; url: string } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origem()}/auth/callback?next=/painel`, skipBrowserRedirect: true },
  });
  if (error || !data.url) {
    console.error("[google]", error?.code, error?.message);
    return { ok: false, erro: "O login com Google não está disponível agora. Entre com e-mail e senha." };
  }
  return { ok: true, url: data.url };
}
