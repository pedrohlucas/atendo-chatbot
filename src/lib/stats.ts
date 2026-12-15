// Métricas calculadas a partir das conversas e agendamentos.
// Usadas na visão geral e na página de relatórios.

import type { Appointment, Conversation } from "./types";
import { lastAt } from "./mock-data";
import { sameDay } from "./utils";

export function firstAt(c: Conversation) {
  return c.messages[0]?.at ?? "";
}

export function inRange(iso: string, from: Date, to: Date) {
  const t = new Date(iso).getTime();
  return t >= from.getTime() && t <= to.getTime();
}

export function daysAgo(n: number, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function conversationsBetween(list: Conversation[], from: Date, to: Date) {
  return list.filter((c) => inRange(firstAt(c), from, to));
}

/** % de conversas resolvidas sem precisar de um humano. */
export function botResolutionRate(list: Conversation[]) {
  if (!list.length) return 0;
  const byBot = list.filter((c) => !c.messages.some((m) => m.from === "atendente") && c.status !== "humano").length;
  return Math.round((byBot / list.length) * 100);
}

/** Tempo médio até a primeira resposta (em segundos). */
export function avgFirstResponseSec(list: Conversation[]) {
  const deltas: number[] = [];
  for (const c of list) {
    const first = c.messages.find((m) => m.from === "cliente");
    const reply = c.messages.find((m) => m.from !== "cliente" && first && m.at >= first.at);
    if (first && reply) deltas.push((new Date(reply.at).getTime() - new Date(first.at).getTime()) / 1000);
  }
  if (!deltas.length) return 0;
  return Math.round(deltas.reduce((a, b) => a + b, 0) / deltas.length);
}

export function needsAttention(list: Conversation[]) {
  return list.filter((c) => c.status === "humano").sort((a, b) => lastAt(b).localeCompare(lastAt(a)));
}

export function appointmentsOn(list: Appointment[], day: Date) {
  return list.filter((a) => a.status !== "cancelado" && sameDay(new Date(a.start), day));
}

/** Conversas por dia (para o gráfico de volume). */
export function conversationsPerDay(list: Conversation[], days: number, now = new Date()) {
  const out: { date: string; label: string; conversas: number; agendamentos: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = daysAgo(i, now);
    out.push({
      date: d.toISOString(),
      label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
      conversas: list.filter((c) => sameDay(new Date(firstAt(c)), d)).length,
      agendamentos: list.filter((c) => sameDay(new Date(firstAt(c)), d) && c.tags.includes("agendamento")).length,
    });
  }
  return out;
}

/** Mapa de calor: dia da semana × hora em que as conversas começam. */
export function heatmap(list: Conversation[]) {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const c of list) {
    const d = new Date(firstAt(c));
    grid[d.getDay()][d.getHours()]++;
  }
  return grid;
}

export function conversationsPerHour(list: Conversation[]) {
  const hours = Array<number>(24).fill(0);
  for (const c of list) hours[new Date(firstAt(c)).getHours()]++;
  return hours.map((n, h) => ({ hora: `${String(h).padStart(2, "0")}h`, conversas: n }));
}

export function topTags(list: Conversation[], limit = 6) {
  const counts = new Map<string, number>();
  for (const c of list) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([tag, n]) => ({ tag, n }));
}
