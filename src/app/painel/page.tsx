"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Avatar, Marca } from "@/components/ui";
import { knowledgeCompleteness } from "@/lib/knowledge-schema";
import { lastAt } from "@/lib/mock-data";
import { appointmentsOn, avgFirstResponseSec, botResolutionRate, conversationsBetween, daysAgo, needsAttention } from "@/lib/stats";
import { usePanel } from "@/lib/store";
import { useAvisosNoAparelho } from "@/components/painel/avisos";
import { cn, formatRelative, formatTime } from "@/lib/utils";

function greeting(h: number) {
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function firstName(full: string) {
  const parts = full.split(" ").filter((p) => !/^(dr|dra|sr|sra)\.?$/i.test(p));
  return parts[0] ?? "";
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function OverviewPage() {
  const { account, knowledge, persona, conversations, appointments, integrations, assinatura, mode } = usePanel();
  const avisos = useAvisosNoAparelho();
  const now = new Date();
  const bot = persona.name || "sua assistente";

  const today = conversationsBetween(conversations, daysAgo(0), now);
  const week = conversationsBetween(conversations, daysAgo(6), now);
  const botBookedToday = appointments.filter((a) => a.source === "bot" && a.status !== "cancelado" && new Date(a.start).toDateString() === now.toDateString()).length;
  const agendaToday = appointmentsOn(appointments, now);
  // Hoje inteiro (o que já passou fica apagado) + próximos dias até ter 4 horários pela frente.
  const upcomingToday = agendaToday.filter((a) => new Date(a.start) > now).length;
  const later = appointments
    .filter((a) => a.status !== "cancelado" && new Date(a.start) > now && new Date(a.start).toDateString() !== now.toDateString())
    .slice(0, Math.max(0, 4 - upcomingToday));
  const agendaList = [...agendaToday, ...later];
  const waiting = needsAttention(conversations);

  const kbPct = knowledgeCompleteness(knowledge);
  // Primeiros passos. Os quatro primeiros fazem a assistente atender; os dois
  // últimos ajudam no dia a dia. Cada um se marca sozinho quando é feito.
  const conta = mode === "conta";
  const steps: { done: boolean; label: string; detail?: string; href: string }[] = [
    { done: kbPct >= 70, label: "Contar sobre o seu negócio", detail: `${kbPct}% preenchido`, href: "/painel/conhecimento" },
    { done: !!persona.updatedAt, label: `Escolher o jeito de falar da ${bot}`, href: "/painel/bot" },
    { done: assinatura.situacao === "teste" || assinatura.situacao === "ativa", label: assinatura.situacao === "vencida" ? "Assinar para a assistente voltar a atender" : "Começar os 7 dias grátis", href: "/painel/conta" },
    { done: integrations.whatsapp.connected, label: "Conectar o WhatsApp", href: "/painel/conexoes" },
    ...(conta && avisos !== "sem-suporte" && avisos !== null
      ? [{ done: avisos === "ligado", label: "Receber avisos neste aparelho", detail: "recomendado", href: "/painel/conta" }]
      : []),
    { done: integrations.googleCalendar.connected, label: "Conectar o Google Agenda", detail: "opcional", href: "/painel/conexoes" },
  ];
  const live = integrations.whatsapp.connected;
  const faltamParaAtender = steps.slice(0, 4).filter((s) => !s.done).length;

  return (
    <div className="space-y-12">
      {/* Recado do dia: a abertura do painel é o que a assistente tem a dizer. */}
      <section aria-labelledby="recado">
        <p className="text-[0.9375rem] text-grafite-2">
          {now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 id="recado" className="mt-1 text-balance text-[1.75rem] font-extrabold tracking-[-0.015em]">
          {greeting(now.getHours())}, {firstName(account?.name ?? "")}.
        </h1>

        {live ? (
          <p className="mt-4 max-w-[34ch] text-pretty text-[1.75rem] leading-snug text-grafite sm:text-[2.125rem]">
            Hoje a {bot} atendeu <strong className="whitespace-nowrap font-extrabold text-brand-700">{plural(today.length, "pessoa", "pessoas")}</strong>
            {" "}e marcou <strong className="whitespace-nowrap font-extrabold text-brand-700">{plural(botBookedToday, "horário", "horários")}</strong>.{" "}
            {waiting.length > 0 ? (
              <Link href="/painel/conversas?f=humano" className="font-bold hover:underline">
                <Marca>{waiting.length === 1 ? "1 conversa espera você." : `${waiting.length} conversas esperam você.`}</Marca>
              </Link>
            ) : (
              <span className="text-grafite-2">Nada esperando por você.</span>
            )}
          </p>
        ) : (
          <p className="mt-4 max-w-[34ch] text-pretty text-[1.75rem] leading-snug sm:text-[2.125rem]">
            A {bot} ainda não está atendendo. {faltamParaAtender === 1 ? "Falta 1 passo" : `Faltam ${faltamParaAtender} passos`} para ela começar.
          </p>
        )}

        {steps.some((s) => !s.done) && (
          <ol className="mt-6 max-w-xl divide-y divide-pauta border-y border-pauta">
            {steps.map((s, i) => (
              <li key={s.label}>
                <Link href={s.href} className="group flex items-center gap-4 py-3">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold",
                      s.done ? "border-brand-600 bg-brand-600 text-sobre-tinta" : "border-brand-200 text-brand-700",
                    )}
                  >
                    {s.done ? <Check className="h-4 w-4" aria-label="Feito" /> : i + 1}
                  </span>
                  <span className={cn("flex-1", s.done ? "text-grafite-2 line-through" : "font-bold group-hover:text-brand-700")}>{s.label}</span>
                  {s.detail && !s.done && <span className="text-sm text-grafite-2">{s.detail}</span>}
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr]">
        {/* Esperando você */}
        <section aria-labelledby="esperando">
          <div className="flex items-baseline justify-between border-b-2 border-grafite pb-2">
            <h2 id="esperando" className="text-lg font-extrabold">Esperando você</h2>
            <Link href="/painel/conversas" className="text-sm font-bold text-brand-700 hover:underline">Todas as conversas</Link>
          </div>
          {waiting.length === 0 ? (
            <p className="py-6 text-grafite-2">Quando a {bot} precisar de você, a conversa aparece aqui.</p>
          ) : (
            <ul className="divide-y divide-pauta">
              {waiting.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link href={`/painel/conversas?c=${c.id}`} className="flex items-start gap-3 py-3.5 hover:bg-folha">
                    <Avatar name={c.contactName} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="font-bold">{c.contactName}</span>
                        <span className="shrink-0 text-sm text-grafite-2">{formatRelative(lastAt(c))}</span>
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[0.9375rem] text-grafite-2">“{c.messages[c.messages.length - 1]?.text}”</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Agenda: folha pautada, horário na margem */}
        <section aria-labelledby="agenda-hoje">
          <div className="flex items-baseline justify-between border-b-2 border-grafite pb-2">
            <h2 id="agenda-hoje" className="text-lg font-extrabold">{later.length ? "Hoje e próximos dias" : "Agenda de hoje"}</h2>
            <Link href="/painel/agenda" className="text-sm font-bold text-brand-700 hover:underline">Abrir agenda</Link>
          </div>
          {agendaList.length === 0 ? (
            <p className="py-6 text-grafite-2">Nenhum horário marcado. Quando a {bot} agendar alguém, aparece aqui.</p>
          ) : (
            <ul>
              {agendaList.map((a) => {
                const past = new Date(a.start) < now;
                const d = new Date(a.start);
                const isToday = d.toDateString() === now.toDateString();
                return (
                  // Horário que já passou fica em cinza (sem transparência, que derruba o contraste).
                  <li key={a.id} className="grid grid-cols-[4.5rem_1fr] border-b border-pauta">
                    <span className={cn("border-r border-red-200 py-3 pr-3 text-right font-bold", past ? "text-grafite-2" : "text-brand-700")}>
                      <span className="block text-xs font-normal text-grafite-2">{isToday ? "hoje" : d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span>
                      {formatTime(a.start)}
                    </span>
                    <span className="py-3 pl-4">
                      <span className={cn("block font-bold", past && "text-grafite-2")}>{a.clientName}</span>
                      <span className="text-[0.9375rem] text-grafite-2">
                        {a.serviceName}
                        {a.status === "pendente" && <span className="ml-2 font-bold text-grafite">(a confirmar)</span>}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {week.length > 0 && (
        <p className="max-w-[70ch] border-t border-pauta pt-5 text-[0.9375rem] text-grafite-2">
          Nos últimos 7 dias: {plural(week.length, "conversa", "conversas")}, {botResolutionRate(week)}% resolvidas sem você,
          primeira resposta em {avgFirstResponseSec(week)} segundos em média.{" "}
          <Link href="/painel/relatorios" className="font-bold text-brand-700 hover:underline">Ver relatórios</Link>
        </p>
      )}
    </div>
  );
}
