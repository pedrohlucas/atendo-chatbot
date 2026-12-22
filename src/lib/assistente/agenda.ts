import "server-only";

// A agenda vista pela assistente: horários livres, marcar, remarcar e cancelar.
// Quem decide se um horário cabe é sempre este código, nunca a IA: ela só
// pede, e aqui se confere o horário de funcionamento e os choques.

import { and, eq, gte, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { agendamentos } from "@/db/schema";
import { ocupadosNoGoogle, sincronizarHorario } from "@/lib/google/agenda";
import type { KnowledgeBase } from "@/lib/types";
import { WEEKDAYS } from "@/lib/utils";

// Fuso do negócio. O Brasil não tem horário de verão desde 2019, então
// Brasília é sempre UTC-3. Quando houver negócios em outros fusos, vira um
// campo do negócio.
export const FUSO = "America/Sao_Paulo";
const OFFSET = "-03:00";
const PASSO_MIN = 30; // de quanto em quanto tempo oferecer horários
const ANTECEDENCIA_MIN = 60; // não marca para daqui a menos de uma hora
const DIAS_MAX = 90; // nem para muito longe

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export const instante = (data: string, hora: string) => new Date(`${data}T${hora}:00${OFFSET}`);
const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export function dataLocal(d: Date) {
  return d.toLocaleDateString("en-CA", { timeZone: FUSO }); // AAAA-MM-DD
}
export function horaLocal(d: Date) {
  return d.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
}
export function diaPorExtenso(d: Date) {
  return d.toLocaleDateString("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long" });
}

// "Hoje é quinta-feira, 17 de dezembro de 2026, 14:05": vai para a assistente
// a cada mensagem, para ela entender "amanhã" e "sexta que vem".
export function agoraPorExtenso(agora = new Date()) {
  const dia = agora.toLocaleDateString("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return `Agora são ${horaLocal(agora)} de ${dia} (${dataLocal(agora)}), horário de Brasília.`;
}

function servicoDaBase(kb: KnowledgeBase, nome: string) {
  const alvo = nome.trim().toLowerCase();
  return kb.services.find((s) => s.name.trim().toLowerCase() === alvo) ?? kb.services.find((s) => s.name.toLowerCase().includes(alvo) && alvo.length > 2);
}

function nomesDosServicos(kb: KnowledgeBase) {
  return kb.services.map((s) => s.name.trim()).filter(Boolean).join(", ") || "nenhum serviço cadastrado";
}

async function ocupados(tx: Tx | ReturnType<typeof db>, negocioId: string, de: Date, ate: Date, exceto?: string) {
  return tx
    .select({ id: agendamentos.id, inicio: agendamentos.inicio, duracaoMin: agendamentos.duracaoMin })
    .from(agendamentos)
    .where(
      and(
        eq(agendamentos.negocioId, negocioId),
        ne(agendamentos.status, "cancelado"),
        // começa antes do fim da janela e termina depois do início (12h de folga para trás)
        gte(agendamentos.inicio, new Date(de.getTime() - 12 * 3600_000)),
        lt(agendamentos.inicio, ate),
        exceto ? ne(agendamentos.id, exceto) : undefined,
      ),
    );
}

const choca = (ini: Date, dur: number, outros: { inicio: Date; duracaoMin: number }[]) =>
  outros.some((o) => ini.getTime() < o.inicio.getTime() + o.duracaoMin * 60_000 && o.inicio.getTime() < ini.getTime() + dur * 60_000);

// Confere se um horário pode ser marcado. Devolve o motivo quando não pode.
function foraDoExpediente(kb: KnowledgeBase, data: string, hora: string, dur: number, agora: Date): string | null {
  const ini = instante(data, hora);
  if (Number.isNaN(ini.getTime())) return "Data ou hora inválida.";
  if (ini.getTime() < agora.getTime() + ANTECEDENCIA_MIN * 60_000) return "Esse horário já passou ou está muito em cima. Ofereça um horário a partir de daqui a uma hora.";
  if (ini.getTime() > agora.getTime() + DIAS_MAX * 864e5) return `Só dá para marcar até ${DIAS_MAX} dias para a frente.`;
  const dia = kb.hours[instante(data, "12:00").getUTCDay()];
  if (!dia?.open) return `O negócio não abre ${WEEKDAYS[instante(data, "12:00").getUTCDay()].toLowerCase()}.`;
  if (minutos(hora) < minutos(dia.start) || minutos(hora) + dur > minutos(dia.end)) {
    return `Fora do horário de funcionamento desse dia (${dia.start} às ${dia.end}), contando a duração de ${dur} min.`;
  }
  return null;
}

// ---- Ferramentas ------------------------------------------------------------

export async function horariosLivres(negocioId: string, kb: KnowledgeBase, data: string, servico: string, agora = new Date()) {
  if (!DATA.test(data)) return "Use a data no formato AAAA-MM-DD.";
  const s = servicoDaBase(kb, servico);
  if (!s) return `Serviço não encontrado. Os serviços são: ${nomesDosServicos(kb)}.`;
  const dur = s.durationMin || 30;
  const dia = kb.hours[instante(data, "12:00").getUTCDay()];
  if (!dia?.open) return `Fechado nesse dia (${diaPorExtenso(instante(data, "12:00"))}). Sugira outro dia.`;

  const [doPainel, doGoogle] = await Promise.all([
    ocupados(db(), negocioId, instante(data, "00:00"), instante(data, "23:59")),
    ocupadosNoGoogle(negocioId, instante(data, "00:00"), instante(data, "23:59")),
  ]);
  const outros = [...doPainel, ...doGoogle];
  const livres: string[] = [];
  for (let m = minutos(dia.start); m + dur <= minutos(dia.end); m += PASSO_MIN) {
    const h = hhmm(m);
    if (!foraDoExpediente(kb, data, h, dur, agora) && !choca(instante(data, h), dur, outros)) livres.push(h);
  }
  const quando = diaPorExtenso(instante(data, "12:00"));
  return livres.length
    ? `Horários livres para ${s.name} (${dur} min) em ${quando}: ${livres.join(", ")}.`
    : `Não há horário livre para ${s.name} em ${quando}. Sugira outro dia.`;
}

export async function marcarHorario(
  negocioId: string,
  kb: KnowledgeBase,
  p: { nome: string; telefone: string; servico: string; data: string; hora: string; observacoes: string },
  agora = new Date(),
) {
  if (!p.nome.trim()) return "Falta o nome do cliente.";
  if (!DATA.test(p.data) || !HORA.test(p.hora)) return "Use a data como AAAA-MM-DD e a hora como HH:MM.";
  const s = servicoDaBase(kb, p.servico);
  if (!s) return `Serviço não encontrado. Os serviços são: ${nomesDosServicos(kb)}.`;
  const dur = s.durationMin || 30;
  const motivo = foraDoExpediente(kb, p.data, p.hora, dur, agora);
  if (motivo) return `Não marquei. ${motivo}`;
  const ini = instante(p.data, p.hora);
  if (choca(ini, dur, await ocupadosNoGoogle(negocioId, ini, new Date(ini.getTime() + dur * 60_000)))) {
    return "Não marquei: esse horário já está ocupado. Consulte os horários livres de novo e ofereça outro.";
  }

  const r = await db().transaction(async (tx) => {
    // Uma marcação por vez neste negócio: duas conversas não pegam o mesmo horário.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${negocioId}))`);
    if (choca(ini, dur, await ocupados(tx, negocioId, ini, new Date(ini.getTime() + dur * 60_000)))) {
      return "Não marquei: esse horário já está ocupado. Consulte os horários livres de novo e ofereça outro.";
    }
    const [novo] = await tx
      .insert(agendamentos)
      .values({
        negocioId,
        clienteNome: p.nome.trim().slice(0, 120),
        telefone: p.telefone.trim().slice(0, 40),
        servico: s.name,
        inicio: ini,
        duracaoMin: dur,
        status: "confirmado",
        origem: "bot",
        observacoes: p.observacoes.trim().slice(0, 1000),
      })
      .returning({ id: agendamentos.id });
    return { id: novo.id, texto: `Marcado: ${s.name} para ${p.nome.trim()} em ${diaPorExtenso(ini)}, às ${p.hora} (código ${novo.id}).` };
  });
  if (typeof r === "string") return r;
  await sincronizarHorario(negocioId, r.id);
  return r.texto;
}

// Próximos horários de um cliente, pelo telefone ou pelo nome.
export async function horariosDoCliente(negocioId: string, telefoneOuNome: string, agora = new Date()) {
  const busca = telefoneOuNome.trim();
  if (busca.length < 3) return "Informe o telefone ou o nome completo do cliente.";
  const digitos = busca.replace(/\D/g, "");
  const lista = await db()
    .select()
    .from(agendamentos)
    .where(and(eq(agendamentos.negocioId, negocioId), ne(agendamentos.status, "cancelado"), gte(agendamentos.inicio, agora)))
    .orderBy(agendamentos.inicio)
    .limit(200);
  const meus = lista.filter((a) =>
    digitos.length >= 8 ? a.telefone.replace(/\D/g, "").endsWith(digitos.slice(-8)) : a.clienteNome.trim().toLowerCase() === busca.toLowerCase(),
  );
  if (!meus.length) return "Nenhum horário futuro encontrado para esse cliente.";
  return meus
    .slice(0, 10)
    .map((a) => `- ${a.servico} em ${diaPorExtenso(a.inicio)}, às ${horaLocal(a.inicio)}, em nome de ${a.clienteNome} (código ${a.id})`)
    .join("\n");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// No WhatsApp, o cliente só mexe nos horários do próprio telefone: compara os
// últimos 8 dígitos (ignora país, DDD e o nono dígito escritos de outro jeito).
const finalDoTelefone = (t: string) => t.replace(/\D/g, "").slice(-8);
export const eDoTelefone = (telefoneDoHorario: string, telefone: string) =>
  finalDoTelefone(telefone).length === 8 && finalDoTelefone(telefoneDoHorario) === finalDoTelefone(telefone);

export async function remarcarHorario(
  negocioId: string,
  kb: KnowledgeBase,
  p: { codigo: string; data: string; hora: string },
  agora = new Date(),
  soDoTelefone?: string,
) {
  if (!UUID.test(p.codigo)) return "Código inválido. Consulte os horários do cliente para pegar o código.";
  if (!DATA.test(p.data) || !HORA.test(p.hora)) return "Use a data como AAAA-MM-DD e a hora como HH:MM.";
  const r = await db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${negocioId}))`);
    const [a] = await tx.select().from(agendamentos).where(and(eq(agendamentos.id, p.codigo), eq(agendamentos.negocioId, negocioId))).limit(1);
    if (!a || a.status === "cancelado") return "Horário não encontrado.";
    if (soDoTelefone && !eDoTelefone(a.telefone, soDoTelefone)) return "Horário não encontrado entre os horários deste cliente.";
    const motivo = foraDoExpediente(kb, p.data, p.hora, a.duracaoMin, agora);
    if (motivo) return `Não remarquei. ${motivo}`;
    const ini = instante(p.data, p.hora);
    const fim = new Date(ini.getTime() + a.duracaoMin * 60_000);
    if (choca(ini, a.duracaoMin, await ocupadosNoGoogle(negocioId, ini, fim))) {
      return "Não remarquei: o novo horário está ocupado. Consulte os horários livres e ofereça outro.";
    }
    if (choca(ini, a.duracaoMin, await ocupados(tx, negocioId, ini, new Date(ini.getTime() + a.duracaoMin * 60_000), a.id))) {
      return "Não remarquei: o novo horário está ocupado. Consulte os horários livres e ofereça outro.";
    }
    await tx.update(agendamentos).set({ inicio: ini, atualizadoEm: new Date(), lembreteEnviadoEm: null }).where(eq(agendamentos.id, a.id));
    return { id: a.id, texto: `Remarcado: ${a.servico} de ${a.clienteNome} agora é em ${diaPorExtenso(ini)}, às ${p.hora}.` };
  });
  if (typeof r === "string") return r;
  await sincronizarHorario(negocioId, r.id);
  return r.texto;
}

export async function cancelarHorario(negocioId: string, codigo: string, soDoTelefone?: string) {
  if (!UUID.test(codigo)) return "Código inválido. Consulte os horários do cliente para pegar o código.";
  if (soDoTelefone) {
    const [atual] = await db().select({ telefone: agendamentos.telefone }).from(agendamentos).where(and(eq(agendamentos.id, codigo), eq(agendamentos.negocioId, negocioId))).limit(1);
    if (!atual || !eDoTelefone(atual.telefone, soDoTelefone)) return "Horário não encontrado entre os horários deste cliente.";
  }
  const [a] = await db()
    .update(agendamentos)
    .set({ status: "cancelado", atualizadoEm: new Date() })
    .where(and(eq(agendamentos.id, codigo), eq(agendamentos.negocioId, negocioId), ne(agendamentos.status, "cancelado")))
    .returning();
  if (a) await sincronizarHorario(negocioId, a.id);
  return a ? `Cancelado: ${a.servico} de ${a.clienteNome} em ${diaPorExtenso(a.inicio)}, às ${horaLocal(a.inicio)}.` : "Horário não encontrado ou já cancelado.";
}
