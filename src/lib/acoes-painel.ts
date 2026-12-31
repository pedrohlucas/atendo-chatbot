"use server";

// O que o painel grava no servidor. Cada ação confere quem está logado e só
// mexe no negócio dessa pessoa: o id que vem do navegador nunca basta sozinho.

import { createHash, createHmac } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { agendamentos, avisosPush, conversas, mensagens, negocios, testesUsados } from "@/db/schema";
import { dadosDoPainel, meuNegocio, type DadosPainel } from "@/db/painel";
import { supabaseServer } from "@/lib/supabase/server";
import { dadosDoNumero, enviarTexto, esquecerToken, foraDaJanela, whatsappConfigurado } from "@/lib/whatsapp/api";
import {
  ErroDaMeta,
  cadastroConfigurado,
  configDoCadastro,
  contasLiberadas,
  desinscreverApp,
  inscreverApp,
  numerosDaConta,
  registrarNumero,
  trocarCodigo,
  type NumeroDaConta,
} from "@/lib/whatsapp/cadastro";
import { cifrar, decifrar, temChave } from "@/lib/google/cifra";
import { souAdmin } from "@/db/admin";
import { cabe } from "@/lib/tamanho";
import { dentroDoLimite } from "@/lib/limite";
import { avisarDono, avisosConfigurados } from "@/lib/avisos";
import { DIAS_DE_TESTE, cpfCnpjValido, situacaoDaAssinatura, whatsappValido } from "@/lib/assinatura";
import { BRAND, CONTATO_EMAIL, PLANO } from "@/lib/brand";
import {
  FOLGA_DIAS,
  asaasConfigurado,
  cancelarAssinatura,
  criarAssinatura,
  criarCliente,
  faturaEmAberto,
  hojeEmBrasilia,
} from "@/lib/pagamento/asaas";
import { apagarEventoDoHorario, desconectarGoogle, sincronizarHorario } from "@/lib/google/agenda";
import { buildDemoAppointments, buildDemoConversations, lastAt } from "@/lib/mock-data";
import type {
  Appointment,
  AppointmentStatus,
  BotPersona,
  ConversationStatus,
  Integrations,
  KnowledgeBase,
} from "@/lib/types";

type Resultado = { ok: true } | { ok: false; erro: string };

const FALHOU = "Não foi possível salvar no servidor. Confira a internet e tente de novo.";
const SEM_SESSAO = "Sua sessão expirou. Entre de novo para continuar.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");


async function comNegocio(fn: (negocioId: string) => Promise<Resultado | void>): Promise<Resultado> {
  try {
    const atual = await meuNegocio();
    if (!atual) return { ok: false, erro: SEM_SESSAO };
    return (await fn(atual.negocio.id)) ?? { ok: true };
  } catch (e) {
    console.error("[painel]", e);
    return { ok: false, erro: FALHOU };
  }
}

export async function carregarPainel(): Promise<DadosPainel | null> {
  const atual = await meuNegocio();
  return atual ? dadosDoPainel(atual.negocio) : null;
}

export async function salvarConhecimento(kb: KnowledgeBase): Promise<Resultado> {
  if (!kb || typeof kb !== "object" || !cabe(kb)) return { ok: false, erro: "As informações do negócio passaram do tamanho permitido." };
  return comNegocio(async (id) => {
    const nome = texto(kb.businessName, 120).trim();
    await db()
      .update(negocios)
      .set({ conhecimento: kb, ...(nome ? { nome } : {}), atualizadoEm: new Date() })
      .where(eq(negocios.id, id));
  });
}

export async function salvarPersona(p: BotPersona): Promise<Resultado> {
  if (!p || typeof p !== "object" || !cabe(p, 50_000)) return { ok: false, erro: "O jeito de falar passou do tamanho permitido." };
  return comNegocio(async (id) => {
    await db().update(negocios).set({ persona: p, atualizadoEm: new Date() }).where(eq(negocios.id, id));
  });
}


// ---- Conversas -------------------------------------------------------------

export async function marcarLida(conversaId: string): Promise<Resultado> {
  if (!UUID.test(conversaId)) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    await db()
      .update(conversas)
      .set({ naoLidas: 0 })
      .where(and(eq(conversas.id, conversaId), eq(conversas.negocioId, id)));
  });
}

const STATUS_CONVERSA: ConversationStatus[] = ["bot", "humano", "encerrada"];

export async function mudarStatusConversa(conversaId: string, status: ConversationStatus): Promise<Resultado> {
  if (!UUID.test(conversaId) || !STATUS_CONVERSA.includes(status)) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    await db()
      .update(conversas)
      .set({ status, atualizadoEm: new Date() })
      .where(and(eq(conversas.id, conversaId), eq(conversas.negocioId, id)));
  });
}

// Resposta escrita por alguém da equipe. A conversa passa para "humano":
// a assistente para de responder até alguém devolver para ela.
export async function enviarMensagemDaEquipe(conversaId: string, msg: { id: string; text: string; at: string }): Promise<Resultado> {
  const corpo = texto(msg.text, 4000).trim();
  if (!UUID.test(conversaId) || !UUID.test(msg.id) || !corpo) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    const [conv] = await db()
      .select({ id: conversas.id, waId: conversas.waId, numeroId: negocios.whatsappNumeroId })
      .from(conversas)
      .innerJoin(negocios, eq(negocios.id, conversas.negocioId))
      .where(and(eq(conversas.id, conversaId), eq(conversas.negocioId, id)))
      .limit(1);
    if (!conv) return { ok: false, erro: "Essa conversa não existe mais." };
    // Conversa que veio do WhatsApp: a resposta vai para o cliente de verdade.
    let externoId: string | null = null;
    if (conv.waId && conv.numeroId) {
      const envio = await enviarTexto(conv.numeroId, conv.waId, corpo);
      if (!envio.ok) {
        console.error("[whatsapp] resposta da equipe", envio.erro);
        return {
          ok: false,
          erro: foraDaJanela(envio.codigo)
            ? "O cliente não escreve há mais de 24 horas, e o WhatsApp só deixa responder dentro desse prazo. A mensagem não foi enviada."
            : "O WhatsApp não aceitou a mensagem agora. Ela não foi enviada; tente de novo.",
        };
      }
      externoId = envio.id;
    }
    await db().insert(mensagens).values({ id: msg.id, conversaId, autor: "atendente", texto: corpo, externoId, enviadaEm: new Date() });
    await db().update(conversas).set({ status: "humano", atualizadoEm: new Date() }).where(eq(conversas.id, conversaId));
  });
}

// ---- Agenda ----------------------------------------------------------------

const STATUS_AGENDA: AppointmentStatus[] = ["confirmado", "pendente", "cancelado"];

export async function salvarAgendamento(a: Appointment): Promise<Resultado> {
  const inicio = new Date(a?.start);
  if (!a || !UUID.test(a.id) || Number.isNaN(inicio.getTime()) || !texto(a.clientName, 120).trim()) {
    return { ok: false, erro: "Confira o nome do cliente e o horário do agendamento." };
  }
  const valores = {
    clienteNome: texto(a.clientName, 120).trim(),
    telefone: texto(a.phone, 40),
    servico: texto(a.serviceName, 120),
    inicio,
    duracaoMin: Math.min(Math.max(Math.round(Number(a.durationMin) || 30), 5), 600),
    status: STATUS_AGENDA.includes(a.status) ? a.status : "confirmado",
    origem: a.source === "bot" ? ("bot" as const) : ("manual" as const),
    observacoes: texto(a.notes, 2000),
  };
  return comNegocio(async (id) => {
    // Cria ou atualiza pelo id, mas só se o horário for deste negócio.
    await db()
      .insert(agendamentos)
      .values({ id: a.id, negocioId: id, ...valores })
      .onConflictDoUpdate({
        target: agendamentos.id,
        // Mudou o horário: o lembrete de véspera vale de novo.
        set: { ...valores, atualizadoEm: new Date(), lembreteEnviadoEm: sql`case when ${agendamentos.inicio} = ${inicio.toISOString()}::timestamptz then ${agendamentos.lembreteEnviadoEm} end` },
        setWhere: eq(agendamentos.negocioId, id),
      });
    // O Google Agenda acompanha depois da resposta, sem atrasar o painel.
    after(() => sincronizarHorario(id, a.id));
  });
}

export async function removerAgendamento(agendamentoId: string): Promise<Resultado> {
  if (!UUID.test(agendamentoId)) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    const [apagado] = await db()
      .delete(agendamentos)
      .where(and(eq(agendamentos.id, agendamentoId), eq(agendamentos.negocioId, id)))
      .returning({ googleEventoId: agendamentos.googleEventoId });
    const evento = apagado?.googleEventoId;
    if (evento) after(() => apagarEventoDoHorario(id, evento));
  });
}

// Enquanto a assistente não está no WhatsApp, a conta pode ganhar conversas
// e horários de exemplo para ver o painel funcionando. Tudo é gerado aqui no
// servidor e gravado de uma vez, sem nada vindo do navegador.
export async function criarExemplos(): Promise<Resultado> {
  const convs = buildDemoConversations();
  const agenda = buildDemoAppointments();
  return comNegocio(async (id) => {
    // Exemplos são para ver o painel funcionando: 3 vezes por dia basta.
    if (!(await dentroDoLimite(`exemplos:${id}`, 3, 86400))) return { ok: false, erro: "Os exemplos já foram adicionados hoje. Tente de novo amanhã." };
    await db().transaction(async (tx) => {
      await tx.insert(conversas).values(
        convs.map((c) => ({
          id: c.id,
          negocioId: id,
          contatoNome: c.contactName,
          telefone: c.phone,
          status: c.status,
          naoLidas: c.unread,
          etiquetas: c.tags,
          atualizadoEm: new Date(lastAt(c) || Date.now()),
        })),
      );
      await tx.insert(mensagens).values(
        convs.flatMap((c) =>
          c.messages.map((m) => ({ id: m.id, conversaId: c.id, autor: m.from, texto: m.text, enviadaEm: new Date(m.at) })),
        ),
      );
      await tx.insert(agendamentos).values(
        agenda.map((a) => ({
          id: a.id,
          negocioId: id,
          clienteNome: a.clientName,
          telefone: a.phone,
          servico: a.serviceName,
          inicio: new Date(a.start),
          duracaoMin: a.durationMin,
          status: a.status,
          origem: a.source,
          observacoes: a.notes,
        })),
      );
    });
  });
}

// ---- WhatsApp ----------------------------------------------------------------

// Liga o número do WhatsApp (pelo ID que aparece no painel da Meta, em
// WhatsApp > Configuração da API) a este negócio.
//
// Caminho manual, só para administrador: números na conta do WhatsApp do
// próprio Atenddo, que usam o WHATSAPP_TOKEN do servidor. Se qualquer conta
// pudesse digitar qualquer ID, poderia pegar as mensagens de outro negócio.
// O cliente liga o número dele pelo cadastro da Meta (concluirCadastroWhatsapp).
export async function conectarWhatsapp(numeroId: string, numero: string): Promise<Resultado> {
  const id = texto(numeroId, 40).trim();
  if (!/^\d{6,20}$/.test(id)) return { ok: false, erro: "O ID do número tem só dígitos. Copie do painel da Meta, em WhatsApp > Configuração da API." };
  if (!(await souAdmin())) {
    return { ok: false, erro: `Por enquanto, a nossa equipe liga o número com você. Escreva para ${CONTATO_EMAIL} que a gente faz junto.` };
  }
  if (!whatsappConfigurado()) return { ok: false, erro: "O WhatsApp ainda não está configurado no servidor (faltam WHATSAPP_TOKEN e WHATSAPP_APP_SECRET)." };
  const dados = await dadosDoNumero(id);
  if (!dados) return { ok: false, erro: "A Meta não encontrou esse ID de número neste app. Confira o ID em WhatsApp > Configuração da API." };
  const exibicao = dados.telefone || texto(numero, 40).trim();
  return comNegocio(async (negocioId) => {
    const [outro] = await db().select({ id: negocios.id }).from(negocios).where(eq(negocios.whatsappNumeroId, id)).limit(1);
    if (outro && outro.id !== negocioId) return { ok: false, erro: "Esse número já está ligado a outra conta." };
    const [atual] = await db().select({ integracoes: negocios.integracoes }).from(negocios).where(eq(negocios.id, negocioId)).limit(1);
    const integracoes: Integrations = {
      googleCalendar: atual?.integracoes?.googleCalendar ?? { connected: false, email: null },
      whatsapp: { connected: true, number: exibicao || id },
    };
    await db()
      .update(negocios)
      .set({ whatsappNumeroId: id, whatsappContaId: null, whatsappToken: null, whatsappNoApp: false, integracoes, atualizadoEm: new Date() })
      .where(eq(negocios.id, negocioId));
    esquecerToken(id);
  });
}

// Mostra o caminho manual (ligar pelo ID) só para a equipe.
export async function possoLigarPeloId() {
  return souAdmin();
}

// O que o navegador precisa para abrir a janela da Meta. Null: cadastro desligado.
export async function configCadastroWhatsapp() {
  if (!cadastroConfigurado() || !temChave() || !(await meuNegocio())) return null;
  return configDoCadastro();
}

// Volta da janela da Meta. O navegador manda o código de uso único e, se a
// janela avisou, a conta e o número escolhidos. Só o código vale como prova:
// a conta precisa estar entre as que o cliente liberou nesse token, e o
// número precisa ser dessa conta.
export async function concluirCadastroWhatsapp(dados: { codigo: string; contaId?: string; numeroId?: string; avisos?: string }): Promise<Resultado> {
  const codigo = texto(dados?.codigo, 2000).trim();
  const contaPedida = texto(dados?.contaId, 40).trim();
  const numeroPedido = texto(dados?.numeroId, 40).trim();
  if (!codigo) return { ok: false, erro: "A janela da Meta fechou antes de terminar. Tente de novo." };
  if (!cadastroConfigurado() || !temChave()) return { ok: false, erro: "A conexão com o WhatsApp ainda não está disponível. Tente mais tarde." };
  return comNegocio(async (negocioId) => {
    if (!(await dentroDoLimite(`wa:cadastro:${negocioId}`, 10, 3600))) return { ok: false, erro: "Muitas tentativas. Espere um pouco e tente de novo." };
    try {
      const token = await trocarCodigo(codigo);
      const { ids: contas, tipo, escopos } = await contasLiberadas(token);
      // Contas onde procurar o número. A escolhida na janela só vale se estiver
      // entre as liberadas no token. Sem lista no token, ele vale para todas as
      // contas do cliente: a prova é conseguir ler a conta (numerosDaConta falha).
      const valida = /^\d{5,30}$/.test(contaPedida) && (!contas.length || contas.includes(contaPedida));
      const candidatas = valida ? [contaPedida] : contas;
      const achados: { contaId: string; numero: NumeroDaConta }[] = [];
      for (const contaId of candidatas.slice(0, 10))
        for (const numero of await numerosDaConta(contaId, token).catch(() => [])) achados.push({ contaId, numero });
      // O número escolhido na janela; sem ele, o que continua no app do
      // celular; sem ele, o único que houver.
      const noApp = achados.filter((a) => a.numero.is_on_biz_app);
      const achado = numeroPedido
        ? achados.find((a) => a.numero.id === numeroPedido)
        : noApp.length === 1 ? noApp[0] : achados.length === 1 ? achados[0] : undefined;
      const avisos = texto(dados?.avisos, 200) || "nenhum";
      const diag = `token: ${tipo}, ${escopos.filter((e) => e.startsWith("whatsapp")).length} permissões do WhatsApp; avisos da janela: ${avisos}; contas no token: ${contas.length}; conta da janela: ${contaPedida ? (valida ? "ok" : "fora do token") : "não veio"}; número da janela: ${numeroPedido ? "veio" : "não veio"}; números achados: ${achados.length}`;
      if (!achado) {
        console.error("[whatsapp] cadastro sem número", diag);
        return { ok: false, erro: `Não encontramos o número que você escolheu na janela da Meta. Tente de novo e vá até o fim. (${diag})` };
      }
      const { contaId, numero } = achado;

      const [outro] = await db().select({ id: negocios.id }).from(negocios).where(eq(negocios.whatsappNumeroId, numero.id)).limit(1);
      if (outro && outro.id !== negocioId) return { ok: false, erro: "Esse número já está ligado a outra conta do Atenddo." };

      // Número que continua no app do celular já está registrado na Meta.
      if (!numero.is_on_biz_app) await registrarNumero(numero.id, token);
      await inscreverApp(contaId, token);

      const [atual] = await db().select({ integracoes: negocios.integracoes, numeroId: negocios.whatsappNumeroId }).from(negocios).where(eq(negocios.id, negocioId)).limit(1);
      const integracoes: Integrations = {
        googleCalendar: atual?.integracoes?.googleCalendar ?? { connected: false, email: null },
        whatsapp: { connected: true, number: numero.display_phone_number || numero.id },
      };
      await db()
        .update(negocios)
        .set({ whatsappNumeroId: numero.id, whatsappContaId: contaId, whatsappToken: cifrar(token), whatsappNoApp: Boolean(numero.is_on_biz_app), integracoes, atualizadoEm: new Date() })
        .where(eq(negocios.id, negocioId));
      if (atual?.numeroId) esquecerToken(atual.numeroId);
      esquecerToken(numero.id);
    } catch (e) {
      console.error("[whatsapp] cadastro", e);
      if (e instanceof ErroDaMeta) return { ok: false, erro: `A Meta recusou a conexão: ${e.message}` };
      throw e;
    }
  });
}

export async function desconectarWhatsapp(): Promise<Resultado> {
  return comNegocio(async (negocioId) => {
    const [atual] = await db()
      .select({ integracoes: negocios.integracoes, numeroId: negocios.whatsappNumeroId, contaId: negocios.whatsappContaId, token: negocios.whatsappToken })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1);
    // Número ligado pelo cliente: a Meta para de mandar as mensagens dele para
    // o Atenddo. Se falhar, desliga do mesmo jeito (o número sai do negócio).
    if (atual?.contaId && atual.token) {
      await desinscreverApp(atual.contaId, decifrar(atual.token)).catch((e) => console.error("[whatsapp] desinscrever", e));
    }
    const integracoes: Integrations = {
      googleCalendar: atual?.integracoes?.googleCalendar ?? { connected: false, email: null },
      whatsapp: { connected: false, number: null },
    };
    await db()
      .update(negocios)
      .set({ whatsappNumeroId: null, whatsappContaId: null, whatsappToken: null, whatsappNoApp: false, integracoes, atualizadoEm: new Date() })
      .where(eq(negocios.id, negocioId));
    if (atual?.numeroId) esquecerToken(atual.numeroId);
  });
}

// ---- Google Agenda ---------------------------------------------------------------
// Conectar é pelo navegador (/api/google/conectar), porque passa pela tela do Google.

export async function desconectarGoogleAgenda(): Promise<Resultado> {
  return comNegocio(async (negocioId) => {
    await desconectarGoogle(negocioId, true);
  });
}

// ---- Teste grátis --------------------------------------------------------------
// A assistente passa a atender no WhatsApp por 7 dias. Pede um e-mail e um
// WhatsApp de contato; cada WhatsApp ganha um teste só.

// O número vira um hash com a chave do servidor: sem a chave, não dá para
// descobrir o número testando todos os celulares possíveis.
function hashDoWhatsapp(w: string) {
  const chave = process.env.ATENDDO_CHAVE;
  return (chave ? createHmac("sha256", chave) : createHash("sha256")).update(w).digest("hex");
}

export async function comecarTeste(email: string, whatsapp: string): Promise<Resultado> {
  const e = texto(email, 200).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, erro: "Confira o e-mail." };
  const w = whatsappValido(texto(whatsapp, 40));
  if (!w) return { ok: false, erro: "Confira o WhatsApp: DDD e número, como (11) 91234-5678." };
  return comNegocio(async (negocioId) => {
    const [outro] = await db().select({ id: negocios.id }).from(negocios).where(eq(negocios.contatoWhatsapp, w)).limit(1);
    const [usado] = await db().select({ h: testesUsados.hash }).from(testesUsados).where(eq(testesUsados.hash, hashDoWhatsapp(w))).limit(1);
    if ((outro && outro.id !== negocioId) || usado) return { ok: false, erro: "Esse WhatsApp já foi usado em outro teste grátis." };
    const [feito] = await db()
      .update(negocios)
      .set({ contatoEmail: e, contatoWhatsapp: w, testeAte: new Date(Date.now() + DIAS_DE_TESTE * 864e5), atualizadoEm: new Date() })
      // Só uma vez por conta: quem já testou ou já assinou não recomeça.
      .where(and(eq(negocios.id, negocioId), isNull(negocios.testeAte), isNull(negocios.assinaturaAte)))
      .returning({ id: negocios.id });
    if (!feito) return { ok: false, erro: "O teste grátis desta conta já foi usado." };
  });
}

// ---- Assinatura (Asaas) -----------------------------------------------------------
// Assinar cria o cliente e a assinatura no Asaas e devolve o link da fatura,
// onde a pessoa paga por Pix, boleto ou cartão. Quem libera a assistente é o
// webhook (/api/pagamento/webhook), quando o pagamento cai.

type ComLink = { ok: true; url: string | null } | { ok: false; erro: string };

const SEM_PAGAMENTO = "O pagamento pelo site ainda não está disponível. Fale com a gente pelo WhatsApp.";
const ASAAS_FALHOU = "Não foi possível abrir o pagamento agora. Tente de novo em alguns minutos.";
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A primeira fatura pode levar uns segundos para aparecer depois de criar a assinatura.
async function linkDaFatura(assinaturaId: string, tentativas = 1) {
  for (let i = 0; i < tentativas; i++) {
    const url = await faturaEmAberto(assinaturaId);
    if (url) return url;
    if (i < tentativas - 1) await espera(1500);
  }
  return null;
}

export async function assinar(cpfCnpj: string): Promise<ComLink> {
  if (!asaasConfigurado()) return { ok: false, erro: SEM_PAGAMENTO };
  const doc = cpfCnpjValido(texto(cpfCnpj, 30));
  if (!doc) return { ok: false, erro: "Confira o CPF ou CNPJ." };
  try {
    const atual = await meuNegocio();
    if (!atual) return { ok: false, erro: SEM_SESSAO };
    const { user, negocio } = atual;
    // Cada clique cria coisas no Asaas: até 10 por hora.
    if (!(await dentroDoLimite(`assinar:${negocio.id}`, 10, 3600))) return { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." };
    if (negocio.asaasAssinaturaId) return { ok: true, url: await linkDaFatura(negocio.asaasAssinaturaId) };

    const nomeDaPessoa = (user.user_metadata as { name?: string; full_name?: string }).name || (user.user_metadata as { full_name?: string }).full_name;
    const cliente =
      negocio.asaasClienteId ??
      (await criarCliente({
        // CNPJ: no nome do negócio. CPF: no nome da pessoa.
        nome: (doc.length === 14 ? negocio.nome : nomeDaPessoa || negocio.nome).slice(0, 100),
        cpfCnpj: doc,
        email: negocio.contatoEmail ?? user.email ?? "",
        celular: negocio.contatoWhatsapp,
        negocioId: negocio.id,
      }));
    if (!negocio.asaasClienteId) await db().update(negocios).set({ asaasClienteId: cliente }).where(eq(negocios.id, negocio.id));

    // Quem ainda tem dias pagos (cancelou e voltou) só paga quando eles acabarem.
    const hoje = hojeEmBrasilia();
    const pagoAte = situacaoDaAssinatura(null, negocio.assinaturaAte).situacao === "ativa" ? negocio.assinaturaAte! : null;
    const primeiroVencimento = pagoAte
      ? new Date(pagoAte.getTime() - FOLGA_DIAS * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" })
      : hoje;

    const assinatura = await criarAssinatura({
      cliente,
      valor: PLANO.preco,
      negocioId: negocio.id,
      descricao: `Plano ${BRAND.name}: assistente de atendimento no WhatsApp`,
      primeiroVencimento: primeiroVencimento > hoje ? primeiroVencimento : hoje,
    });
    // Dois cliques ao mesmo tempo: fica a primeira assinatura, a outra é cancelada.
    const [gravou] = await db()
      .update(negocios)
      .set({ asaasAssinaturaId: assinatura, atualizadoEm: new Date() })
      .where(and(eq(negocios.id, negocio.id), isNull(negocios.asaasAssinaturaId)))
      .returning({ id: negocios.id });
    if (!gravou) {
      await cancelarAssinatura(assinatura);
      const [n] = await db().select({ a: negocios.asaasAssinaturaId }).from(negocios).where(eq(negocios.id, negocio.id)).limit(1);
      return { ok: true, url: n?.a ? await linkDaFatura(n.a) : null };
    }
    return { ok: true, url: await linkDaFatura(assinatura, 4) };
  } catch (e) {
    console.error("[asaas] assinar", e);
    return { ok: false, erro: ASAAS_FALHOU };
  }
}

export async function abrirFatura(): Promise<ComLink> {
  if (!asaasConfigurado()) return { ok: false, erro: SEM_PAGAMENTO };
  try {
    const atual = await meuNegocio();
    if (!atual) return { ok: false, erro: SEM_SESSAO };
    const id = atual.negocio.asaasAssinaturaId;
    return { ok: true, url: id ? await linkDaFatura(id) : null };
  } catch (e) {
    console.error("[asaas] fatura", e);
    return { ok: false, erro: ASAAS_FALHOU };
  }
}

// Para a cobrança. Os dias já pagos continuam valendo até o fim.
export async function cancelarAssinaturaAtual(): Promise<Resultado> {
  if (!asaasConfigurado()) return { ok: false, erro: SEM_PAGAMENTO };
  return comNegocio(async (negocioId) => {
    const [n] = await db().select({ a: negocios.asaasAssinaturaId }).from(negocios).where(eq(negocios.id, negocioId)).limit(1);
    if (!n?.a) return;
    await cancelarAssinatura(n.a);
    await db().update(negocios).set({ asaasAssinaturaId: null, atualizadoEm: new Date() }).where(eq(negocios.id, negocioId));
  });
}

// ---- Avisos no aparelho ---------------------------------------------------------
// O navegador pede permissão, gera a inscrição e manda para cá.

export async function ligarAvisos(insc: { endpoint: string; keys?: { p256dh?: string; auth?: string } }): Promise<Resultado> {
  if (!avisosConfigurados()) return { ok: false, erro: "Os avisos ainda não estão disponíveis neste servidor." };
  const endpoint = texto(insc?.endpoint, 1000);
  const p256dh = texto(insc?.keys?.p256dh, 200);
  const auth = texto(insc?.keys?.auth, 100);
  let valido = false;
  try {
    valido = new URL(endpoint).protocol === "https:";
  } catch {}
  if (!valido || !/^[\w-]+$/.test(p256dh) || !/^[\w-]+$/.test(auth)) return { ok: false, erro: "O navegador mandou uma inscrição inválida. Tente de novo." };
  return comNegocio(async (negocioId) => {
    const [{ total }] = await db().select({ total: sql<number>`count(*)::int` }).from(avisosPush).where(eq(avisosPush.negocioId, negocioId));
    if (total >= 20) return { ok: false, erro: "Já são 20 aparelhos recebendo avisos. Desligue em algum antes." };
    await db()
      .insert(avisosPush)
      .values({ negocioId, endpoint, p256dh, auth })
      .onConflictDoUpdate({ target: avisosPush.endpoint, set: { negocioId, p256dh, auth } });
  });
}

export async function desligarAvisos(endpoint: string): Promise<Resultado> {
  return comNegocio(async (negocioId) => {
    await db().delete(avisosPush).where(and(eq(avisosPush.endpoint, texto(endpoint, 1000)), eq(avisosPush.negocioId, negocioId)));
  });
}

export async function testarAviso(): Promise<Resultado> {
  return comNegocio(async (negocioId) => {
    if (!(await dentroDoLimite(`aviso-teste:${negocioId}`, 5, 600))) return { ok: false, erro: "Espere alguns minutos para testar de novo." };
    await avisarDono(negocioId, { titulo: "Avisos ligados", corpo: "É assim que você vai saber quando um cliente precisar de você.", url: "/painel", etiqueta: "teste" });
  });
}

// ---- Excluir a conta -------------------------------------------------------------
// Apaga o acesso e tudo do negócio (conversas, agenda, base, avisos): as tabelas
// apagam em cascata a partir do usuário. Antes, encerra a cobrança no Asaas e
// tira a permissão do Google. Do WhatsApp do teste grátis fica só o hash.

export async function excluirConta(confirmacao: string): Promise<Resultado> {
  if (texto(confirmacao, 20).trim().toLowerCase() !== "excluir") return { ok: false, erro: "Digite excluir para confirmar." };
  try {
    const atual = await meuNegocio();
    if (!atual) return { ok: false, erro: SEM_SESSAO };
    const n = atual.negocio;
    if (n.asaasAssinaturaId) {
      if (!asaasConfigurado()) return { ok: false, erro: "Não foi possível encerrar a cobrança agora. Fale com o suporte para excluir a conta." };
      await cancelarAssinatura(n.asaasAssinaturaId); // se falhar, para aqui: nada de cobrar quem saiu
    }
    if (n.googleToken) await desconectarGoogle(n.id, true);
    if (n.contatoWhatsapp) await db().insert(testesUsados).values({ hash: hashDoWhatsapp(n.contatoWhatsapp) }).onConflictDoNothing();
    await db().execute(sql`delete from auth.users where id = ${atual.user.id}`);
    const supabase = await supabaseServer();
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined); // limpa os cookies da sessão
  } catch (e) {
    console.error("[painel] excluir conta", e);
    return { ok: false, erro: "Não foi possível excluir a conta agora. Tente de novo em alguns minutos." };
  }
  return { ok: true };
}
