"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bot, CalendarDays, ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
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
                <div key={d.toISOString()} className="border-b border-l border-slate-200 py-2 text-center">
                  <p className="text-xs text-grafite-2">{WEEKDAYS_SHORT[d.getDay()]}</p>
                  <p className={cn("mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold", today ? "bg-brand-600 text-white" : "text-grafite")}>{d.getDate()}</p>
                </div>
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
                        onClick={() => setDraft(a)}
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
