"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, CalendarDays, ChevronLeft, ChevronRight, MessageCircle, Plus, X } from "lucide-react";
import { Badge, Button, Card, Dialog, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { usePanel } from "@/lib/store";
import type { Appointment, AppointmentStatus } from "@/lib/types";
import { WEEKDAYS_SHORT, cn, formatTime, sameDay } from "@/lib/utils";

const HOUR_PX = 56;
const STATUS_STYLE: Record<AppointmentStatus, string> = {
  confirmado: "border-brand-600 bg-brand-50 text-brand-900",
  pendente: "border-amber-400 bg-marca/35 text-grafite",
  cancelado: "border-slate-300 bg-slate-50 text-slate-400 line-through",
};

function startOfWeek(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

type Draft = Omit<Appointment, "id"> & { id?: string };

export default function AgendaPage() {
  const appointments = usePanel((s) => s.appointments);
  const knowledge = usePanel((s) => s.knowledge);
  const google = usePanel((s) => s.integrations.googleCalendar);
  // A semana visível fica na URL (?semana=2026-12-13) para o voltar do navegador funcionar.
  const router = useRouter();
  const params = useSearchParams();
  const weekStart = useMemo(() => {
    const raw = params.get("semana");
    const parsed = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : null;
    return startOfWeek(parsed && !isNaN(parsed.getTime()) ? parsed : new Date());
  }, [params]);
  const setWeekStart = (d: Date) => {
    const isCurrent = sameDay(startOfWeek(d), startOfWeek(new Date()));
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    router.replace(isCurrent ? "/painel/agenda" : `/painel/agenda?semana=${iso}`, { scroll: false });
  };
  const [draft, setDraft] = useState<Draft | null>(null);
  // Resumo aberto: de um dia (clique no cabeçalho) ou de um horário (clique no bloco).
  const [summary, setSummary] = useState<{ day: Date } | { id: string } | null>(null);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  }).filter((d, i) => knowledge.hours[i]?.open || appointments.some((a) => sameDay(new Date(a.start), d)));

  // Faixa de horas visível = horário de funcionamento (com margem).
  const [firstHour, lastHour] = useMemo(() => {
    const open = knowledge.hours.filter((h) => h.open);
    if (!open.length) return [7, 19];
    const min = Math.min(...open.map((h) => Number(h.start.slice(0, 2))));
    const max = Math.max(...open.map((h) => Number(h.end.slice(0, 2)) + (h.end.endsWith("00") ? 0 : 1)));
    return [Math.max(0, min - 1), Math.min(24, max + 1)];
  }, [knowledge.hours]);
  const hours = Array.from({ length: lastHour - firstHour }, (_, i) => firstHour + i);

  const shift = (n: number) => {
    const x = new Date(weekStart);
    x.setDate(x.getDate() + n * 7);
    setWeekStart(x);
  };

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const weekCount = appointments.filter((a) => a.status !== "cancelado" && new Date(a.start) >= weekStart && new Date(a.start) <= new Date(weekEnd.getTime() + 864e5)).length;

  function newAt(day: Date, hour: number) {
    const start = new Date(day);
    start.setHours(hour, 0, 0, 0);
    const svc = knowledge.services[0];
    setDraft({ clientName: "", phone: "", serviceName: svc?.name ?? "", durationMin: svc?.durationMin ?? 30, start: start.toISOString(), status: "confirmado", source: "manual", notes: "" });
  }

  return (
    <>
      <PageHeader
        title="Agenda"
        description="Horários marcados pela assistente e pela equipe."
        action={<Button onClick={() => newAt(new Date(), Math.max(new Date().getHours() + 1, firstHour + 1))}><Plus className="h-4 w-4" /> Novo agendamento</Button>}
      />

      {!google.connected && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[10px] border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          <CalendarDays className="h-4 w-4" />
          <span className="flex-1">Conecte o Google Agenda para a assistente consultar sua disponibilidade real e criar os eventos automaticamente.</span>
          <Link href="/painel/conexoes" className="font-medium underline">Conectar</Link>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
          <Button size="sm" variant="secondary" onClick={() => setWeekStart(startOfWeek(new Date()))}>Hoje</Button>
          <Button size="sm" variant="ghost" onClick={() => shift(-1)} aria-label="Semana anterior"><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => shift(1)} aria-label="Próxima semana"><ChevronRight className="h-4 w-4" /></Button>
          <p className="text-sm font-medium text-slate-900">
            {weekStart.toLocaleDateString("pt-BR", { day: "numeric", month: "short" })} – {weekEnd.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: "numeric" })}
          </p>
          <span className="ml-auto text-sm text-slate-500">{weekCount} agendamento{weekCount === 1 ? "" : "s"}</span>
        </div>

        <div className="overflow-x-auto">
          <div className="grid min-w-[720px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
            <div className="border-b border-slate-200" />
            {days.map((d) => {
              const today = sameDay(d, new Date());
              return (
                <button
                  key={d.toISOString()}
                  onClick={() => setSummary({ day: d })}
                  aria-label={`Resumo de ${d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}`}
                  className="border-b border-l border-slate-200 py-2 text-center hover:bg-brand-50/40"
                >
                  <span className="block text-xs text-grafite-2">{WEEKDAYS_SHORT[d.getDay()]}</span>
                  <span className={cn("mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold", today ? "bg-brand-600 text-sobre-tinta" : "text-grafite")}>{d.getDate()}</span>
                </button>
              );
            })}

            <div className="relative">
              {hours.map((h) => (
                <div key={h} className="pr-2 text-right text-[11px] text-slate-400" style={{ height: HOUR_PX }}>
                  <span className="relative -top-2">{String(h).padStart(2, "0")}:00</span>
                </div>
              ))}
            </div>

            {days.map((d) => {
              const dayHours = knowledge.hours[d.getDay()];
              const dayAppts = appointments.filter((a) => sameDay(new Date(a.start), d));
              return (
                <div key={d.toISOString()} className="relative border-l border-slate-200">
                  {hours.map((h) => {
                    const hh = `${String(h).padStart(2, "0")}:00`;
                    const closed = !dayHours?.open || hh < dayHours.start.slice(0, 2) + ":00" || hh >= dayHours.end;
                    return (
                      <button
                        key={h}
                        onClick={() => newAt(d, h)}
                        className={cn("block w-full border-b border-slate-100 hover:bg-brand-50/40", closed && "bg-slate-50")}
                        style={{ height: HOUR_PX }}
                        aria-label={`Novo agendamento ${hh}`}
                      />
                    );
                  })}
                  {dayAppts.map((a) => {
                    const s = new Date(a.start);
                    const top = (s.getHours() + s.getMinutes() / 60 - firstHour) * HOUR_PX;
                    const height = Math.max((a.durationMin / 60) * HOUR_PX, 22);
                    return (
                      <button
                        key={a.id}
                        onClick={() => setSummary({ id: a.id })}
                        className={cn("absolute inset-x-1 overflow-hidden rounded-md border-l-4 px-2 py-0.5 text-left text-xs", STATUS_STYLE[a.status])}
                        style={{ top, height }}
                      >
                        <p className="flex items-center gap-1 truncate font-medium">
                          {a.source === "bot" && <Bot className="h-3 w-3 shrink-0" />}
                          {a.clientName}
                        </p>
                        {height > 30 && <p className="truncate opacity-75"><span className="font-bold">{formatTime(a.start)}</span> {a.serviceName}</p>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
          <span className="flex items-center gap-1"><Bot className="h-3 w-3" /> marcado pela assistente</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand-600" /> confirmado</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> pendente</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-300" /> cancelado</span>
        </div>
      </Card>

      {summary && "day" in summary && (
        <DaySummary
          day={summary.day}
          onOpen={(id) => setSummary({ id })}
          onNew={() => {
            setSummary(null);
            newAt(summary.day, Math.max(firstHour + 1, 8));
          }}
          onClose={() => setSummary(null)}
        />
      )}
      {summary && "id" in summary && (
        <AppointmentSummary
          id={summary.id}
          onEdit={(a) => {
            setSummary(null);
            setDraft(a);
          }}
          onClose={() => setSummary(null)}
        />
      )}
      {draft && <AppointmentDialog draft={draft} onClose={() => setDraft(null)} />}
    </>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AppointmentDialog({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const services = usePanel((s) => s.knowledge.services);
  const add = usePanel((s) => s.addAppointment);
  const update = usePanel((s) => s.updateAppointment);
  const remove = usePanel((s) => s.removeAppointment);
  const [a, setA] = useState<Draft>(draft);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Ao pedir para excluir, o foco vai para a opção segura (manter).
  useEffect(() => {
    if (confirmDelete) document.getElementById("manter-horario")?.focus();
  }, [confirmDelete]);
  const patch = (p: Partial<Draft>) => setA((x) => ({ ...x, ...p }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (a.id) update(a.id, a);
    else add(a);
    onClose();
  }

  return (
    <Dialog onClose={onClose} labelledBy="agendamento-titulo" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 id="agendamento-titulo" className="font-bold">{a.id ? "Editar agendamento" : "Novo agendamento"}</h2>
          <div className="flex items-center gap-2">
            {a.source === "bot" && <Badge color="green"><Bot className="h-3 w-3" /> marcado pela assistente</Badge>}
            <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Fechar"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cliente"><Input name="clientName" autoComplete="off" required value={a.clientName} onChange={(e) => patch({ clientName: e.target.value })} /></Field>
            <Field label="Telefone"><Input type="tel" name="phone" autoComplete="off" inputMode="tel" value={a.phone} onChange={(e) => patch({ phone: e.target.value })} /></Field>
          </div>
          <Field label="Serviço">
            {services.length ? (
              <Select
                value={a.serviceName}
                onChange={(e) => {
                  const svc = services.find((s) => s.name === e.target.value);
                  patch({ serviceName: e.target.value, durationMin: svc?.durationMin ?? a.durationMin });
                }}
              >
                {!services.some((s) => s.name === a.serviceName) && <option value={a.serviceName}>{a.serviceName || "—"}</option>}
                {services.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </Select>
            ) : (
              <Input value={a.serviceName} onChange={(e) => patch({ serviceName: e.target.value })} />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Data e hora" className="sm:col-span-2">
              <Input type="datetime-local" required value={toLocalInput(a.start)} onChange={(e) => e.target.value && patch({ start: new Date(e.target.value).toISOString() })} />
            </Field>
            <Field label="Duração (min)">
              <Input type="number" min={5} step={5} value={a.durationMin} onChange={(e) => patch({ durationMin: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Status">
            <Select value={a.status} onChange={(e) => patch({ status: e.target.value as AppointmentStatus })}>
              <option value="confirmado">Confirmado</option>
              <option value="pendente">Pendente</option>
              <option value="cancelado">Cancelado</option>
            </Select>
          </Field>
          <Field label="Observações"><Textarea rows={2} value={a.notes} onChange={(e) => patch({ notes: e.target.value })} /></Field>
          {confirmDelete ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-sm">Excluir o horário de {a.clientName || "este cliente"}? Não dá para desfazer.</p>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} id="manter-horario">Manter</Button>
                <Button type="button" variant="danger" size="sm" onClick={() => { remove(a.id!); onClose(); }}>Excluir horário</Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between pt-2">
              {a.id ? (
                <Button type="button" variant="danger" onClick={() => setConfirmDelete(true)}>Excluir</Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
                <Button type="submit">{a.id ? "Salvar alterações" : "Agendar"}</Button>
              </div>
            </div>
          )}
        </form>
      </Card>
    </Dialog>
  );
}

const STATUS_BADGE: Record<AppointmentStatus, { color: "green" | "amber" | "slate"; label: string }> = {
  confirmado: { color: "green", label: "confirmado" },
  pendente: { color: "amber", label: "falta confirmar" },
  cancelado: { color: "slate", label: "cancelado" },
};

const digits = (t: string) => t.replace(/\D/g, "");
const endOf = (a: Appointment) => new Date(new Date(a.start).getTime() + a.durationMin * 60000).toISOString();
const longDay = (d: Date) => d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

function SummaryHeader({ id, title, children, onClose }: { id: string; title: string; children?: React.ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="min-w-0">
        <h2 id={id} className="font-bold first-letter:uppercase">{title}</h2>
        {children}
      </div>
      <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100" aria-label="Fechar"><X className="h-4 w-4" /></button>
    </div>
  );
}

// Resumo do dia: quem vem, a que horas e para quê.
function DaySummary({ day, onOpen, onNew, onClose }: { day: Date; onOpen: (id: string) => void; onNew: () => void; onClose: () => void }) {
  const appointments = usePanel((s) => s.appointments);
  const hours = usePanel((s) => s.knowledge.hours[day.getDay()]);
  const list = appointments.filter((a) => sameDay(new Date(a.start), day)).sort((x, y) => x.start.localeCompare(y.start));
  const active = list.filter((a) => a.status !== "cancelado");
  const byBot = active.filter((a) => a.source === "bot").length;
  const pending = active.filter((a) => a.status === "pendente").length;
  const busyMin = active.reduce((t, a) => t + a.durationMin, 0);

  const resumo = !active.length
    ? "Nenhum horário marcado."
    : [
        `${active.length} ${active.length === 1 ? "horário" : "horários"}, ${busyMin >= 60 ? `${Math.floor(busyMin / 60)}h${busyMin % 60 ? ` ${busyMin % 60}min` : ""}` : `${busyMin} min`} de atendimento`,
        byBot ? `${byBot} ${byBot === 1 ? "marcado" : "marcados"} pela assistente` : "",
      ].filter(Boolean).join(", ") + ".";

  return (
    <Dialog onClose={onClose} labelledBy="dia-titulo" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
      <Card>
        <SummaryHeader id="dia-titulo" title={longDay(day)} onClose={onClose}>
          <p className="mt-1 text-sm text-grafite-2">
            {hours?.open ? `Aberto das ${hours.start} às ${hours.end}.` : "Fechado neste dia."} {resumo}
          </p>
          {pending > 0 && (
            <p className="mt-2 text-sm"><span className="marca-texto">{pending} {pending === 1 ? "horário espera" : "horários esperam"} a sua confirmação.</span></p>
          )}
        </SummaryHeader>
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((a) => (
              <li key={a.id}>
                <button onClick={() => onOpen(a.id)} className={cn("flex w-full items-start gap-4 px-5 py-3 text-left hover:bg-slate-50", a.status === "cancelado" && "text-slate-400")}>
                  <span className="w-28 shrink-0 whitespace-nowrap text-sm font-bold tabular-nums">{formatTime(a.start)} às {formatTime(endOf(a))}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("flex items-center gap-1.5 font-medium", a.status === "cancelado" && "line-through")}>
                      {a.clientName}
                      {a.source === "bot" && <Bot className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-label="marcado pela assistente" />}
                    </span>
                    <span className="block truncate text-sm text-grafite-2">{a.serviceName || "Serviço não informado"}</span>
                  </span>
                  {a.status !== "confirmado" && <Badge color={STATUS_BADGE[a.status].color}>{STATUS_BADGE[a.status].label}</Badge>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-grafite-2">O dia está livre. Os horários que a assistente ou a equipe marcarem aparecem aqui.</p>
        )}
        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <Button variant="secondary" size="sm" onClick={onNew}><Plus className="h-4 w-4" /> Marcar horário neste dia</Button>
        </div>
      </Card>
    </Dialog>
  );
}

// Resumo de um horário: quem reservou, para quê, como e o histórico do cliente.
function AppointmentSummary({ id, onEdit, onClose }: { id: string; onEdit: (a: Appointment) => void; onClose: () => void }) {
  const a = usePanel((s) => s.appointments.find((x) => x.id === id));
  const appointments = usePanel((s) => s.appointments);
  const services = usePanel((s) => s.knowledge.services);
  const conversations = usePanel((s) => s.conversations);
  const update = usePanel((s) => s.updateAppointment);
  const [confirmCancel, setConfirmCancel] = useState(false);
  useEffect(() => {
    if (confirmCancel) document.getElementById("manter-horario")?.focus();
  }, [confirmCancel]);
  if (!a) return null;

  const phone = digits(a.phone);
  const service = services.find((s) => s.name === a.serviceName);
  // Outros horários do mesmo cliente (pelo telefone; sem telefone, pelo nome).
  const same = (x: Appointment) => x.id !== a.id && x.status !== "cancelado" && (phone ? digits(x.phone) === phone : x.clientName.trim().toLowerCase() === a.clientName.trim().toLowerCase());
  const history = appointments.filter(same).sort((x, y) => x.start.localeCompare(y.start));
  const before = history.filter((x) => x.start < a.start);
  const next = history.find((x) => x.start > a.start);
  const conversation = phone ? conversations.find((c) => digits(c.phone) === phone) : undefined;
  const whatsapp = phone ? `https://wa.me/${phone.length <= 11 ? "55" + phone : phone}` : null;

  const historico = !before.length
    ? "Primeira vez que vem."
    : `Já veio ${before.length} ${before.length === 1 ? "vez" : "vezes"}, a última em ${new Date(before.at(-1)!.start).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}.`;

  return (
    <Dialog onClose={onClose} labelledBy="horario-titulo" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
      <Card>
        <SummaryHeader id="horario-titulo" title={a.clientName} onClose={onClose}>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-grafite-2">
            <Badge color={STATUS_BADGE[a.status].color}>{STATUS_BADGE[a.status].label}</Badge>
            {a.source === "bot" ? (
              <span className="flex items-center gap-1"><Bot className="h-3.5 w-3.5 text-brand-600" /> Marcado pela assistente, no WhatsApp</span>
            ) : (
              <span>Marcado pela equipe, no painel</span>
            )}
          </p>
        </SummaryHeader>

        <dl className="grid grid-cols-[7rem_1fr] gap-x-4 gap-y-3 px-5 py-4 text-sm">
          <dt className="text-grafite-2">Quando</dt>
          <dd className="first-letter:uppercase">
            {longDay(new Date(a.start))}, <span className="font-bold tabular-nums">{formatTime(a.start)} às {formatTime(endOf(a))}</span>
          </dd>
          <dt className="text-grafite-2">Serviço</dt>
          <dd>
            {a.serviceName || "Não informado"}
            <span className="text-grafite-2"> ({a.durationMin} min{service?.price ? `, ${service.price}` : ""})</span>
          </dd>
          <dt className="text-grafite-2">Telefone</dt>
          <dd className="flex flex-wrap items-center gap-x-3">
            {a.phone || "Não informado"}
            {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:underline">Abrir no WhatsApp</a>}
          </dd>
          <dt className="text-grafite-2">Histórico</dt>
          <dd>
            {historico}
            {next && ` Também tem horário em ${new Date(next.start).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}.`}
          </dd>
          {a.notes.trim() && (
            <>
              <dt className="text-grafite-2">Observações</dt>
              <dd className="whitespace-pre-line">{a.notes}</dd>
            </>
          )}
        </dl>

        {conversation && (
          <Link href={`/painel/conversas?c=${conversation.id}`} className="mx-5 mb-4 flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50">
            <MessageCircle className="h-4 w-4 text-brand-600" />
            <span className="flex-1">Ver a conversa com {conversation.contactName}</span>
          </Link>
        )}

        <div className="border-t border-slate-100 px-5 py-3">
          {confirmCancel ? (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">Cancelar o horário de {a.clientName}?</p>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(false)} id="manter-horario">Manter</Button>
                <Button variant="danger" size="sm" onClick={() => { update(a.id, { status: "cancelado" }); setConfirmCancel(false); }}>Cancelar horário</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {a.status !== "cancelado" ? (
                <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirmCancel(true)}>Cancelar horário</Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => onEdit(a)}>Editar</Button>
                {a.status === "pendente" && <Button size="sm" onClick={() => update(a.id, { status: "confirmado" })}>Confirmar horário</Button>}
                {a.status === "cancelado" && <Button size="sm" onClick={() => update(a.id, { status: "confirmado" })}>Reativar horário</Button>}
              </div>
            </div>
          )}
        </div>
      </Card>
    </Dialog>
  );
}
