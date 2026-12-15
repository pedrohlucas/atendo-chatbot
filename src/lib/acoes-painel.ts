"use server";

// O que o painel grava no servidor. Cada ação confere quem está logado e só
// mexe no negócio dessa pessoa: o id que vem do navegador nunca basta sozinho.

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agendamentos, conversas, mensagens, negocios } from "@/db/schema";
import { dadosDoPainel, meuNegocio, type DadosPainel } from "@/db/painel";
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

// Documentos inteiros (base, jeito de falar) têm um teto de tamanho para
// ninguém encher o banco por engano ou de propósito.
function cabe(doc: unknown, maxBytes = 200_000) {
  return JSON.stringify(doc ?? null).length <= maxBytes;
}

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

export async function salvarIntegracoes(i: Integrations): Promise<Resultado> {
  if (!i || typeof i !== "object" || !cabe(i, 5_000)) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    await db().update(negocios).set({ integracoes: i, atualizadoEm: new Date() }).where(eq(negocios.id, id));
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
      .select({ id: conversas.id })
      .from(conversas)
      .where(and(eq(conversas.id, conversaId), eq(conversas.negocioId, id)))
      .limit(1);
    if (!conv) return { ok: false, erro: "Essa conversa não existe mais." };
    // A mensagem chega ao cliente pelo WhatsApp na etapa do motor; por ora, fica registrada.
    await db().insert(mensagens).values({ id: msg.id, conversaId, autor: "atendente", texto: corpo });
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
        set: { ...valores, atualizadoEm: new Date() },
        setWhere: eq(agendamentos.negocioId, id),
      });
  });
}

export async function removerAgendamento(agendamentoId: string): Promise<Resultado> {
  if (!UUID.test(agendamentoId)) return { ok: false, erro: FALHOU };
  return comNegocio(async (id) => {
    await db().delete(agendamentos).where(and(eq(agendamentos.id, agendamentoId), eq(agendamentos.negocioId, id)));
  });
}

// Enquanto a assistente não está no WhatsApp, a conta pode ganhar conversas
// e horários de exemplo para ver o painel funcionando. Tudo é gerado aqui no
// servidor e gravado de uma vez, sem nada vindo do navegador.
export async function criarExemplos(): Promise<Resultado> {
  const convs = buildDemoConversations();
  const agenda = buildDemoAppointments();
  return comNegocio(async (id) => {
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
