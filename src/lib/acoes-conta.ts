"use server";

// Ações de conta que rodam no servidor: criar conta, entrar, sair e carregar
// os dados de quem está logado. O navegador nunca fala direto com o banco.

import { cookies, headers } from "next/headers";
import type { AuthError, User } from "@supabase/supabase-js";
import { db } from "@/db";
import { negocios } from "@/db/schema";
import { dadosDoPainel, negocioDoUsuario, type DadosPainel } from "@/db/painel";
import { DEMO_COOKIE, PLANO_COOKIE, supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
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
      return "Falta confirmar o seu e-mail. Abra o link que enviamos para a sua caixa de entrada.";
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
    case "over_request_rate_limit":
      return "Muitas tentativas seguidas. Espere um minuto e tente de novo.";
    default:
      return "Não foi possível concluir agora. Tente de novo em instantes.";
  }
}

// Endereço deste site, para o link de confirmação do e-mail voltar para cá.
async function origem() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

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
    plan: negocio.plano,
    businessName: negocio.nome,
    painel: await dadosDoPainel(negocio),
  };
}

export async function minhaConta(): Promise<ContaServidor | null> {
  if (!supabaseConfigurado) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return data.user ? carregar(data.user) : null;
}

export async function criarConta(input: {
  name: string;
  email: string;
  password: string;
  businessName: string;
  plan?: string;
  knowledge?: KnowledgeBase;
}): Promise<{ ok: true; conta: ContaServidor } | { ok: true; confirmar: true } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const name = input.name.trim().slice(0, 120);
  const businessName = input.businessName.trim().slice(0, 120);
  const email = input.email.trim().toLowerCase();
  if (!name || !businessName || !email) return { ok: false, erro: "Preencha nome, negócio e e-mail." };
  if (input.password.length < 8) return { ok: false, erro: "A senha precisa de pelo menos 8 caracteres." };

  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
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
      // Plano escolhido na landing (?plano=...). Ainda sem cobrança: é só a escolha.
      plano: input.plan === "profissional" ? "profissional" : "essencial",
      conhecimento: input.knowledge ? { ...input.knowledge, businessName } : null,
    })
    .onConflictDoNothing();

  await saiDoExemplo();
  if (!data.session) return { ok: true, confirmar: true };
  return { ok: true, conta: await carregar(data.user) };
}

export async function entrar(email: string, password: string): Promise<{ ok: true; conta: ContaServidor } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error || !data.user) return { ok: false, erro: error ? traduz(error) : "E-mail ou senha incorretos." };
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
  (await cookies()).set(DEMO_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
}

export async function atualizarNome(name: string): Promise<{ ok: true } | Falha> {
  if (!supabaseConfigurado) return { ok: true };
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: true }; // clínica de exemplo: fica só no navegador
  const { error } = await supabase.auth.updateUser({ data: { name: name.trim().slice(0, 120) } });
  return error ? { ok: false, erro: traduz(error) } : { ok: true };
}

// ---- Esqueci minha senha -----------------------------------------------------

// Manda o link para criar uma senha nova. A resposta é sempre a mesma, exista
// ou não a conta, para ninguém usar esta tela para descobrir e-mails cadastrados.
export async function pedirNovaSenha(email: string): Promise<{ ok: true } | Falha> {
  if (!supabaseConfigurado) return SEM_SUPABASE;
  const limpo = email.trim().toLowerCase();
  if (!limpo.includes("@")) return { ok: false, erro: "Esse e-mail não parece válido. Confira se está digitado certo." };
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
  if (password.length < 8) return { ok: false, erro: "A senha precisa de pelo menos 8 caracteres." };
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, erro: "Esse link expirou ou já foi usado. Peça um link novo." };
  const { data: atualizado, error } = await supabase.auth.updateUser({ password });
  if (error || !atualizado.user) return { ok: false, erro: error ? traduz(error) : "Não foi possível concluir agora. Tente de novo em instantes." };
  await saiDoExemplo();
  return { ok: true, conta: await carregar(atualizado.user) };
}

// ---- Entrar com Google -------------------------------------------------------

// Devolve o endereço do Google para onde o navegador deve ir. O plano escolhido
// na landing vai num cookie curto e é usado quando a conta nasce no retorno.
export async function entrarComGoogle(plan?: string): Promise<{ ok: true; url: string } | Falha> {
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
  if (plan === "profissional" || plan === "essencial") {
    (await cookies()).set(PLANO_COOKIE, plan, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 15 });
  }
  return { ok: true, url: data.url };
}
