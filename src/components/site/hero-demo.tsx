"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

// A demonstração da abertura: uma conversa de WhatsApp às 22h e, quando a
// assistente marca o horário, ele aparece escrito na agenda de papel.
// É o único movimento automático da página (e some com movimento reduzido).

const MESSAGES: { from: "cliente" | "assistente"; text: string; time: string }[] = [
  { from: "cliente", text: "Oi, vocês atendem sábado? Queria marcar uma limpeza", time: "22:04" },
  { from: "assistente", text: "Oi! No sábado atendemos das 8h às 12h. A limpeza custa R$ 200 e leva 45 minutos. Tenho às 9h ou às 10h30. Qual prefere?", time: "22:04" },
  { from: "cliente", text: "9h", time: "22:05" },
  { from: "assistente", text: "Marcado: sábado às 9h, limpeza. Te mando um lembrete na sexta.", time: "22:05" },
];

const AGENDA = [
  { time: "8:00", name: "Marcos A.", what: "Avaliação" },
  { time: "9:00", name: "Juliana R.", what: "Limpeza", isNew: true },
  { time: "10:30", name: "", what: "" },
  { time: "11:15", name: "Rita S.", what: "Retorno" },
];

// Quanto tempo cada passo espera antes de aparecer (ms).
const DELAYS = [600, 1500, 1700, 1300, 900];
const LAST = MESSAGES.length + 1; // mensagens + a anotação na agenda

export function HeroDemo() {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: number[] = [];
    if (reduced) {
      timers.push(window.setTimeout(() => setStep(LAST), 0));
    } else {
      let t = 0;
      for (let i = 1; i <= LAST; i++) {
        t += DELAYS[i - 1];
        timers.push(window.setTimeout(() => setStep(i), t));
      }
    }
    return () => timers.forEach(clearTimeout);
  }, [run]);

  const booked = step >= LAST;

  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:mx-0">
      {/* Conversa */}
      <div className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-pauta bg-chat-fundo shadow-[0_24px_60px_-30px_rgb(17_29_71/0.45)]">
        <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-lg" aria-hidden>🦷</span>
          <div>
            <p className="text-sm font-bold">Odonto Sorriso</p>
            <p className="text-xs opacity-80">online agora</p>
          </div>
        </div>
        <ol aria-label="Exemplo de conversa no WhatsApp" className="flex min-h-[330px] flex-col justify-end gap-2 p-3 pb-16">
          {MESSAGES.map((m, i) => (
            <li
              key={i}
              aria-hidden={step <= i}
              className={cn(
                "flex transition-[opacity,transform] duration-300",
                m.from === "cliente" ? "justify-end" : "justify-start",
                step > i ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
              )}
            >
              <p className={cn("max-w-[85%] rounded-lg px-3 py-2 text-[0.9375rem] leading-snug text-grafite shadow-sm", m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada")}>
                {m.text}
                <span className="ml-2 align-bottom text-[0.6875rem] text-grafite-2">{m.time}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>

      {/* Agenda de papel */}
      <div className="relative -mt-12 ml-auto w-[82%] max-w-[320px] rotate-[1.5deg] rounded-md border border-pauta bg-folha p-4 shadow-[0_18px_40px_-24px_rgb(17_29_71/0.5)]">
        <p className="border-b-2 border-grafite pb-1 text-sm font-extrabold">Sábado</p>
        <ul aria-label="Agenda de sábado">
          {AGENDA.map((a) => {
            const visible = !a.isNew || booked;
            return (
              <li key={a.time} className="grid grid-cols-[3.25rem_1fr] border-b border-pauta text-sm">
                <span className="border-r border-red-200 py-1.5 pr-2 text-right font-bold text-brand-700">{a.time}</span>
                <span className="min-h-[2.1rem] py-1.5 pl-3">
                  {a.name && (
                    <span className={cn("transition-opacity duration-500", visible ? "opacity-100" : "opacity-0")} aria-hidden={!visible}>
                      {a.isNew ? (
                        <span className="marca-texto font-bold text-brand-700">{a.name}, {a.what.toLowerCase()}</span>
                      ) : (
                        <span className="text-brand-700">{a.name}, {a.what.toLowerCase()}</span>
                      )}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className={cn("mt-2 text-xs text-grafite-2 transition-opacity duration-500", booked ? "opacity-100" : "opacity-0")} aria-live="polite">
          {booked ? "Marcado pela assistente às 22:05" : ""}
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          setStep(0);
          setRun((r) => r + 1);
        }}
        className={cn("mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline", !booked && "invisible")}
      >
        <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Ver de novo
      </button>
    </div>
  );
}
