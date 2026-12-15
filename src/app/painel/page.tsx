"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Bot, CalendarCheck, CalendarDays, CheckCircle2, Circle, Clock, MessagesSquare, Plug, UserRound } from "lucide-react";
import { Avatar, Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { knowledgeCompleteness } from "@/lib/knowledge-schema";
import { lastAt } from "@/lib/mock-data";
import { appointmentsOn, botResolutionRate, conversationsBetween, daysAgo, needsAttention } from "@/lib/stats";
import { usePanel } from "@/lib/store";
import { cn, formatRelative, formatTime, sameDay } from "@/lib/utils";

export default function OverviewPage() {
  const { account, knowledge, persona, conversations, appointments, integrations } = usePanel();
  const now = new Date();
  const kbPct = knowledgeCompleteness(knowledge);

  const today = conversationsBetween(conversations, daysAgo(0), now);
  const week = conversationsBetween(conversations, daysAgo(6), now);
  const todaysAppointments = appointmentsOn(appointments, now);
  const upcoming = appointments.filter((a) => a.status !== "cancelado" && new Date(a.start) >= now).slice(0, 5);
  const attention = needsAttention(conversations).slice(0, 4);

  const steps = [
    { done: !!account, label: "Criar sua conta", href: "/painel/conta", icon: UserRound },
    { done: kbPct >= 70, label: `Preencher a base de conhecimento (${kbPct}%)`, href: "/painel/conhecimento", icon: BookOpen },
    { done: !!persona.updatedAt, label: "Definir a personalidade do bot", href: "/painel/bot", icon: Bot },
    { done: integrations.whatsapp.connected, label: "Conectar o WhatsApp", href: "/painel/conexoes", icon: Plug },
    { done: integrations.googleCalendar.connected, label: "Conectar o Google Agenda (opcional)", href: "/painel/conexoes", icon: CalendarDays },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHeader
        title={`Olá, ${firstName(account?.name ?? "")} 👋`}
        description={`Resumo do atendimento de ${knowledge.businessName || "seu negócio"}.`}
      />

      {doneCount < steps.length && (
        <Card className="mb-6">
          <CardHeader
            title="Deixe seu assistente pronto para atender"
            description={`${doneCount} de ${steps.length} passos concluídos`}
          />
          <div className="px-5 pt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </div>
          </div>
          <ul className="grid gap-1 p-3 sm:grid-cols-2">
            {steps.map((s) => (
              <li key={s.label}>
                <Link href={s.href} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-slate-50">
                  {s.done ? <CheckCircle2 className="h-5 w-5 text-brand-600" /> : <Circle className="h-5 w-5 text-slate-300" />}
                  <span className={cn("flex-1", s.done ? "text-slate-400 line-through" : "text-slate-700")}>{s.label}</span>
                  {!s.done && <ArrowRight className="h-4 w-4 text-slate-400" />}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon={MessagesSquare} label="Conversas hoje" value={today.length} hint={`${week.length} nos últimos 7 dias`} />
        <Kpi icon={CalendarCheck} label="Agendamentos hoje" value={todaysAppointments.length} hint={upcoming.length ? `próximo: ${sameDay(new Date(upcoming[0].start), now) ? "hoje" : new Date(upcoming[0].start).toLocaleDateString("pt-BR", { weekday: "short" })} às ${formatTime(upcoming[0].start)}` : "nenhum próximo"} />
        <Kpi icon={Bot} label="Resolvidas pelo bot" value={`${botResolutionRate(week)}%`} hint="últimos 7 dias" />
        <Kpi icon={Clock} label="Aguardando você" value={attention.length} hint="conversas passadas para humano" highlight={attention.length > 0} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Precisam de atenção"
            description="Conversas que o bot passou para a equipe"
            action={<Link href="/painel/conversas" className="text-sm font-medium text-brand-700 hover:underline">Ver todas</Link>}
          />
          {attention.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title="Tudo em dia" description="Nenhuma conversa aguardando atendimento humano." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {attention.map((c) => (
                <li key={c.id}>
                  <Link href={`/painel/conversas?c=${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <Avatar name={c.contactName} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900">{c.contactName}</p>
                      <p className="truncate text-sm text-slate-500">{c.messages[c.messages.length - 1]?.text}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">{formatRelative(lastAt(c))}</p>
                      {c.unread > 0 && <Badge color="green" className="mt-1">{c.unread} nova{c.unread > 1 ? "s" : ""}</Badge>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Próximos agendamentos"
            action={<Link href="/painel/agenda" className="text-sm font-medium text-brand-700 hover:underline">Abrir agenda</Link>}
          />
          {upcoming.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-5 w-5" />} title="Agenda livre" description="Quando o bot marcar horários, eles aparecem aqui." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map((a) => (
                <li key={a.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="w-14 text-center">
                    <p className="text-xs uppercase text-slate-400">{new Date(a.start).toLocaleDateString("pt-BR", { weekday: "short" })}</p>
                    <p className="text-sm font-semibold text-slate-900">{formatTime(a.start)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900">{a.clientName}</p>
                    <p className="truncate text-sm text-slate-500">{a.serviceName}</p>
                  </div>
                  <Badge color={a.status === "confirmado" ? "green" : "amber"}>{a.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function Kpi({ icon: Icon, label, value, hint, highlight }: { icon: React.ElementType; label: string; value: React.ReactNode; hint: string; highlight?: boolean }) {
  return (
    <Card className={cn("p-5", highlight && "border-amber-200 bg-amber-50/50")}>
      <div className="flex items-center gap-2 text-sm text-slate-500">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </Card>
  );
}

function firstName(full: string) {
  const parts = full.split(" ").filter((p) => !/^(dr|dra|sr|sra)\.?$/i.test(p));
  return parts[0] ?? "";
}
