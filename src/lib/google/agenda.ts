import "server-only";

// Google Agenda de um negócio: conectar (OAuth), ver o que já está ocupado e
// manter um evento para cada horário marcado no Atenddo.
//
// Regra de ouro: o Google nunca derruba um agendamento. Se a API falhar, a
// agenda do painel continua valendo e o erro só vai para o log.

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agendamentos, negocios } from "@/db/schema";
import { cifrar, decifrar, temChave } from "./cifra";

const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const REVOGAR = "https://oauth2.googleapis.com/revoke";
const API = "https://www.googleapis.com/calendar/v3/calendars/primary";
// Ler e escrever eventos. Não pede acesso a mais nada da conta.
export const ESCOPO = "https://www.googleapis.com/auth/calendar.events";
const FUSO = "America/Sao_Paulo";
const ESPERA_MS = 8000;
export const ESTADO_COOKIE = "atenddo_google_estado";

export const googleAgendaConfigurado = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && temChave());

// ---- Conectar -----------------------------------------------------------------

export function enderecoDeAutorizacao(redirectUri: string, estado: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: ESCOPO,
    access_type: "offline", // devolve o refresh token: a assistente usa a agenda sem a pessoa estar logada
    prompt: "consent", // garante o refresh token mesmo se a pessoa já autorizou antes
    include_granted_scopes: "true",
    state: estado,
  });
  return `${AUTH}?${p}`;
}

interface Tokens {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
}

async function pedirToken(corpo: Record<string, string>): Promise<Tokens> {
  const r = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...corpo }),
    signal: AbortSignal.timeout(ESPERA_MS),
  });
  return (await r.json().catch(() => ({ error: `http ${r.status}` }))) as Tokens;
}

// Troca o código da volta do Google pelos tokens e grava no negócio.
// "sem-permissao": a pessoa desmarcou a caixa da agenda na tela do Google.
export async function concluirConexao(negocioId: string, code: string, redirectUri: string): Promise<"ok" | "sem-permissao" | "erro"> {
  const t = await pedirToken({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
  if (t.error || !t.access_token) {
    console.error("[google] troca do código", t.error);
    return "erro";
  }
  if (!t.scope?.split(" ").includes(ESCOPO)) return "sem-permissao";
  if (!t.refresh_token) {
    console.error("[google] veio sem refresh token");
    return "erro";
  }
  // O id da agenda principal é o e-mail da conta: é o que o painel mostra.
  const r = await fetch(API, { headers: { Authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(ESPERA_MS) });
  const agenda = r.ok ? ((await r.json()) as { id?: string }).id ?? "Google Agenda" : "Google Agenda";

  await db()
    .update(negocios)
    .set({ googleToken: cifrar(t.refresh_token), googleAgenda: agenda, atualizadoEm: new Date() })
    .where(eq(negocios.id, negocioId));
  cache.set(negocioId, { token: t.access_token, expira: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000 });
  return "ok";
}

// Tira a conexão. Os eventos já criados ficam no Google.
export async function desconectarGoogle(negocioId: string, revogar: boolean) {
  const [n] = await db().select({ token: negocios.googleToken }).from(negocios).where(eq(negocios.id, negocioId)).limit(1);
  await db().update(negocios).set({ googleToken: null, googleAgenda: null, atualizadoEm: new Date() }).where(eq(negocios.id, negocioId));
  cache.delete(negocioId);
  if (revogar && n?.token) {
    try {
      await fetch(REVOGAR, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: decifrar(n.token) }),
        signal: AbortSignal.timeout(ESPERA_MS),
      });
    } catch (e) {
      console.error("[google] revogar", e);
    }
  }
}

// ---- Token de acesso ------------------------------------------------------------

// O token de acesso dura uma hora; fica guardado em memória até perto de vencer.
const cache = new Map<string, { token: string; expira: number }>();

async function tokenDeAcesso(negocioId: string): Promise<string | null> {
  if (!googleAgendaConfigurado()) return null;
  const guardado = cache.get(negocioId);
  if (guardado && guardado.expira > Date.now()) return guardado.token;

  const [n] = await db().select({ token: negocios.googleToken }).from(negocios).where(eq(negocios.id, negocioId)).limit(1);
  if (!n?.token) return null;
  const t = await pedirToken({ refresh_token: decifrar(n.token), grant_type: "refresh_token" });
  if (t.error === "invalid_grant") {
    // A pessoa tirou o acesso no Google (ou ele venceu): o painel passa a
    // mostrar a agenda como desconectada, e ela conecta de novo.
    console.error("[google] acesso revogado ou vencido; desconectando", negocioId);
    await desconectarGoogle(negocioId, false);
    return null;
  }
  if (!t.access_token) throw new Error(`Google não renovou o token: ${t.error ?? "sem resposta"}`);
  cache.set(negocioId, { token: t.access_token, expira: Date.now() + ((t.expires_in ?? 3600) - 120) * 1000 });
  return t.access_token;
}

async function chamar(token: string, metodo: string, caminho: string, corpo?: unknown) {
  return fetch(`${API}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": "application/json" } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(ESPERA_MS),
  });
}

// ---- Ocupados ----------------------------------------------------------------------

interface EventoGoogle {
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { self?: boolean; responseStatus?: string }[];
  extendedProperties?: { private?: { atenddo?: string } };
}

const quando = (p?: { dateTime?: string; date?: string }) =>
  p?.dateTime ? new Date(p.dateTime) : p?.date ? new Date(`${p.date}T00:00:00-03:00`) : null;

// Compromissos do Google que ocupam o horário: os que a pessoa marcou fora do
// Atenddo. Os criados pelo Atenddo já estão na agenda do painel. Eventos
// marcados como "Disponível" (como os de dia inteiro, por padrão) e convites
// recusados não ocupam. Devolve [] quando o Google não está conectado ou falha.
export async function ocupadosNoGoogle(negocioId: string, de: Date, ate: Date): Promise<{ inicio: Date; duracaoMin: number }[]> {
  try {
    const token = await tokenDeAcesso(negocioId);
    if (!token) return [];
    const p = new URLSearchParams({ timeMin: de.toISOString(), timeMax: ate.toISOString(), singleEvents: "true", maxResults: "250" });
    const r = await chamar(token, "GET", `/events?${p}`);
    if (!r.ok) throw new Error(`events.list http ${r.status}`);
    const { items = [] } = (await r.json()) as { items?: EventoGoogle[] };
    return items.flatMap((e) => {
      if (e.status === "cancelled" || e.transparency === "transparent" || e.extendedProperties?.private?.atenddo) return [];
      if (e.attendees?.some((a) => a.self && a.responseStatus === "declined")) return [];
      const ini = quando(e.start);
      const fim = quando(e.end);
      if (!ini || !fim || fim <= ini) return [];
      return [{ inicio: ini, duracaoMin: Math.ceil((fim.getTime() - ini.getTime()) / 60_000) }];
    });
  } catch (e) {
    console.error("[google] ocupados", e);
    return [];
  }
}

// ---- Eventos ----------------------------------------------------------------------

type Agendamento = typeof agendamentos.$inferSelect;

function evento(a: Agendamento) {
  const fim = new Date(a.inicio.getTime() + a.duracaoMin * 60_000);
  const linhas = [
    a.telefone && `Telefone: ${a.telefone}`,
    a.observacoes && `Observações: ${a.observacoes}`,
    a.origem === "bot" ? "Marcado pela assistente do Atenddo." : "Marcado no painel do Atenddo.",
  ].filter(Boolean);
  return {
    summary: `${a.status === "pendente" ? "(a confirmar) " : ""}${a.servico ? `${a.servico}: ` : ""}${a.clienteNome}`,
    description: linhas.join("\n"),
    start: { dateTime: a.inicio.toISOString(), timeZone: FUSO },
    end: { dateTime: fim.toISOString(), timeZone: FUSO },
    extendedProperties: { private: { atenddo: a.id } },
  };
}

// Deixa o Google igual ao horário do painel: cria, atualiza ou apaga o evento.
export async function sincronizarHorario(negocioId: string, agendamentoId: string) {
  try {
    const token = await tokenDeAcesso(negocioId);
    if (!token) return;
    const [a] = await db()
      .select()
      .from(agendamentos)
      .where(and(eq(agendamentos.id, agendamentoId), eq(agendamentos.negocioId, negocioId)))
      .limit(1);
    if (!a) return;

    if (a.status === "cancelado") {
      if (a.googleEventoId) {
        await apagarEvento(token, a.googleEventoId);
        await db().update(agendamentos).set({ googleEventoId: null }).where(eq(agendamentos.id, a.id));
      }
      return;
    }

    if (a.googleEventoId) {
      const r = await chamar(token, "PATCH", `/events/${encodeURIComponent(a.googleEventoId)}`, evento(a));
      if (r.ok) return;
      // Apagado no Google (ou era de outra conta Google): cria de novo abaixo.
      if (r.status !== 404 && r.status !== 410) throw new Error(`events.patch http ${r.status}`);
    }
    const r = await chamar(token, "POST", "/events", evento(a));
    if (!r.ok) throw new Error(`events.insert http ${r.status}`);
    const { id } = (await r.json()) as { id: string };
    await db().update(agendamentos).set({ googleEventoId: id }).where(eq(agendamentos.id, a.id));
  } catch (e) {
    console.error("[google] sincronizar", agendamentoId, e);
  }
}

// Para quando o horário some do painel (excluído, não cancelado).
export async function apagarEventoDoHorario(negocioId: string, googleEventoId: string) {
  try {
    const token = await tokenDeAcesso(negocioId);
    if (token) await apagarEvento(token, googleEventoId);
  } catch (e) {
    console.error("[google] apagar", e);
  }
}

async function apagarEvento(token: string, id: string) {
  const r = await chamar(token, "DELETE", `/events/${encodeURIComponent(id)}`);
  if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`events.delete http ${r.status}`);
}
