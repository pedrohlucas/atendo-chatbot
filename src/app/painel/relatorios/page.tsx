"use client";

import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import {
  avgFirstResponseSec,
  botResolutionRate,
  conversationsBetween,
  conversationsPerDay,
  conversationsPerHour,
  daysAgo,
  heatmap,
  topTags,
} from "@/lib/stats";
import { usePanel } from "@/lib/store";
import { useTheme } from "@/lib/theme";
import { WEEKDAYS_SHORT, cn } from "@/lib/utils";

const PERIODS = [
  { days: 7, label: "7 dias" },
  { days: 14, label: "14 dias" },
  { days: 30, label: "30 dias" },
];

// Cores dos gráficos por tema. Sequencial de um só tom (tinta azul):
// no claro vai do papel à tinta escura; no escuro, do fundo à tinta clara.
const PALETTES = {
  light: {
    seq: ["#f1efe9", "#d5eae6", "#a9d3cb", "#79b8ad", "#4a9b90", "#2a7f75", "#12605a", "#08302e"],
    bar: "#4a9b90", peak: "#ff7a59", grid: "#e2e8f0", axisLine: "#cbd5e1", tick: "#64748b", cursor: "#f1f5f9",
  },
  dark: {
    seq: ["#162120", "#15322f", "#1e4743", "#26665f", "#2f8f84", "#5fb8ab", "#9ad8cd", "#d6f1ec"],
    bar: "#2f8f84", peak: "#ff8a6b", grid: "#283143", axisLine: "#3a4458", tick: "#9aa4b8", cursor: "#1f2737",
  },
};

export default function ReportsPage() {
  const C = PALETTES[useTheme()];
  const AXIS = { fontSize: 11, fill: C.tick };
  const conversations = usePanel((s) => s.conversations);
  const appointments = usePanel((s) => s.appointments);
  // Período e modo tabela ficam na URL (?periodo=7&tabela=1).
  const router = useRouter();
  const params = useSearchParams();
  const days = PERIODS.find((p) => String(p.days) === params.get("periodo"))?.days ?? 30;
  const showTable = params.get("tabela") === "1";
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.replace(qs ? `/painel/relatorios?${qs}` : "/painel/relatorios", { scroll: false });
  };

  const data = useMemo(() => {
    const now = new Date();
    const from = daysAgo(days - 1, now);
    const list = conversationsBetween(conversations, from, now);
    const prev = conversationsBetween(conversations, daysAgo(days * 2 - 1, now), new Date(from.getTime() - 1));
    const botAppts = appointments.filter((a) => a.source === "bot" && new Date(a.start) >= from && new Date(a.start) <= now && a.status !== "cancelado").length;
    const perHour = conversationsPerHour(list);
    const peak = perHour.reduce((a, b) => (b.conversas > a.conversas ? b : a), perHour[0]);
    return {
      list,
      prevCount: prev.length,
      botAppts,
      perDay: conversationsPerDay(list, days, now),
      perHour,
      peak,
      grid: heatmap(list),
      tags: topTags(list),
      resolution: botResolutionRate(list),
      handoffs: list.filter((c) => c.status === "humano" || c.messages.some((m) => m.from === "atendente")).length,
      firstResponse: avgFirstResponseSec(list),
    };
  }, [conversations, appointments, days]);

  const delta = data.prevCount ? Math.round(((data.list.length - data.prevCount) / data.prevCount) * 100) : null;
  const gridMax = Math.max(1, ...data.grid.flat());
  const hoursShown = Array.from({ length: 16 }, (_, i) => i + 6); // 06h–21h
  const peakHours = [...data.perHour].sort((a, b) => b.conversas - a.conversas).slice(0, 3).filter((h) => h.conversas > 0);

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Quanto a assistente atendeu, quanto agendou e quando seus clientes mais procuram você."
        action={
          <div className="flex rounded-md border border-pauta bg-folha p-0.5" role="group" aria-label="Período">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                onClick={() => setParam("periodo", p.days === 30 ? null : String(p.days))}
                aria-pressed={days === p.days}
                className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition-colors", days === p.days ? "bg-brand-600 text-sobre-tinta" : "text-slate-600 hover:bg-slate-50")}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {data.list.length === 0 ? (
        <Card>
          <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="Ainda sem dados" description="Assim que a assistente começar a atender no WhatsApp, os números aparecem aqui." />
        </Card>
      ) : (
        <div className="space-y-6">
          <dl className="grid divide-pauta overflow-hidden rounded-[10px] border border-pauta bg-folha max-lg:divide-y sm:grid-cols-2 lg:grid-cols-5 lg:divide-x">
            <Stat label="Conversas" value={data.list.length} hint={delta === null ? "primeiro período com dados" : `${delta >= 0 ? "+" : ""}${delta}% vs. período anterior`} />
            <Stat label="Horários marcados" value={data.botAppts} hint="pela assistente, sem cancelados" />
            <Stat label="Resolvidas sem humano" value={`${data.resolution}%`} hint={`${data.handoffs} passaram para a equipe`} />
            <Stat label="Primeira resposta" value={data.firstResponse < 60 ? `${data.firstResponse}s` : `${Math.round(data.firstResponse / 60)} min`} hint="tempo médio" />
            <Stat label="Horário de pico" value={data.peak?.hora ?? "—"} hint={`${data.peak?.conversas ?? 0} conversas nesse horário`} />
          </dl>

          <Card>
            <CardHeader
              title="Conversas por dia"
              action={
                <button onClick={() => setParam("tabela", showTable ? null : "1")} aria-pressed={showTable} className="text-sm font-medium text-brand-700 hover:underline">
                  {showTable ? "Ver gráfico" : "Ver tabela"}
                </button>
              }
            />
            {showTable ? (
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-papel text-left text-xs text-grafite-2">
                    <tr><th className="px-5 py-2 font-medium">Dia</th><th className="px-5 py-2 text-right font-medium">Conversas</th><th className="px-5 py-2 text-right font-medium">Pedidos de agendamento</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...data.perDay].reverse().map((d) => (
                      <tr key={d.date}><td className="px-5 py-2 text-slate-700">{d.label}</td><td className="px-5 py-2 text-right tabular-nums">{d.conversas}</td><td className="px-5 py-2 text-right tabular-nums">{d.agendamentos}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-64 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.perDay} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid vertical={false} stroke={C.grid} />
                    <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: C.axisLine }} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: C.cursor }} content={<ChartTip unit="conversas" />} />
                    <Bar dataKey="conversas" fill={C.bar} radius={[4, 4, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader
                title="Horários de pico"
                description={peakHours.length ? `Mais movimento às ${peakHours.map((h) => h.hora).join(", ")}. Bom momento para ter alguém disponível.` : undefined}
              />
              <div className="h-60 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.perHour.slice(6, 22)} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                    <CartesianGrid vertical={false} stroke={C.grid} />
                    <XAxis dataKey="hora" tick={AXIS} tickLine={false} axisLine={{ stroke: C.axisLine }} />
                    <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip cursor={{ fill: C.cursor }} content={<ChartTip unit="conversas" />} />
                    <Bar dataKey="conversas" radius={[4, 4, 0, 0]} maxBarSize={22}>
                      {data.perHour.slice(6, 22).map((h) => (
                        <Cell key={h.hora} fill={h.hora === data.peak?.hora ? C.peak : C.bar} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader title="Assuntos mais procurados" />
              <ul className="space-y-3 p-5">
                {data.tags.map((t) => (
                  <li key={t.tag}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="capitalize text-slate-700">{t.tag}</span>
                      <span className="tabular-nums text-slate-500">{t.n}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div className="h-2 rounded-full bg-brand-500" style={{ width: `${(t.n / data.tags[0].n) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card>
            <CardHeader title="Mapa de calor da semana" description="Quando as conversas começam, por dia da semana e hora. Quanto mais forte a cor, mais movimento." />
            <div className="overflow-x-auto p-5">
              <div className="inline-grid min-w-full gap-[2px]" style={{ gridTemplateColumns: `40px repeat(${hoursShown.length}, minmax(28px, 1fr))` }}>
                <div />
                {hoursShown.map((h) => <div key={h} className="pb-1 text-center text-[11px] text-slate-400">{h}h</div>)}
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <Row key={d} seq={C.seq} day={d} values={hoursShown.map((h) => data.grid[d][h])} hours={hoursShown} max={gridMax} />
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                menos
                {C.seq.map((c) => <span key={c} className="h-3 w-5 rounded-sm" style={{ background: c }} />)}
                mais
              </div>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function Row({ seq, day, values, hours, max }: { seq: string[]; day: number; values: number[]; hours: number[]; max: number }) {
  return (
    <>
      <div className="flex items-center text-xs text-slate-500">{WEEKDAYS_SHORT[day]}</div>
      {values.map((v, i) => {
        const level = v === 0 ? 0 : Math.min(seq.length - 1, 1 + Math.floor((v / max) * (seq.length - 2)));
        const label = `${WEEKDAYS_SHORT[day]} ${hours[i]}h: ${v} conversa${v === 1 ? "" : "s"}`;
        return (
          <div key={i} role="img" className="group relative h-7 rounded-sm" style={{ background: seq[level] }} aria-label={label}>
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-[#111827] px-2 py-1 text-xs text-white group-hover:block">
              {label}
            </span>
          </div>
        );
      })}
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint: string }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-sm text-grafite-2">{label}</dt>
      <dd className="mt-1 text-[1.625rem] font-extrabold leading-none tracking-[-0.01em] text-brand-700">{value}</dd>
      <dd className="mt-1.5 text-xs text-grafite-2">{hint}</dd>
    </div>
  );
}

function ChartTip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-slate-200 bg-folha px-3 py-2 text-xs shadow-md">
      <p className="text-slate-500">{label}</p>
      <p className="font-semibold text-slate-900">{payload[0].value} {unit}</p>
    </div>
  );
}
