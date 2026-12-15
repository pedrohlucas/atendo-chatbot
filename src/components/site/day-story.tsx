"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Check, Hand } from "lucide-react";
import { cn } from "@/lib/utils";

// Cena guiada pela rolagem: o celular fica no lugar, inclinado de leve, e as
// mensagens do dia chegam uma a uma conforme a pessoa rola. Do lado, o horário
// e o título de cada conversa se revezam. É o único momento animado da página.
//
// A rolagem define um alvo e o desenho persegue esse alvo a cada quadro
// (requestAnimationFrame), escrevendo direto no DOM, sem re-renderizar o React.

type Outcome = "resolvido" | "agendado" | "voce";
type Msg = { from: "cliente" | "assistente"; text: string };

const STEPS: { time: string; title: string; outcome: Outcome; chat: Msg[] }[] = [
  {
    time: "07:12",
    title: "Antes de abrir",
    outcome: "resolvido",
    chat: [
      { from: "cliente", text: "Bom dia! Quanto custa a consulta com dermatologista?" },
      { from: "assistente", text: "Bom dia! A consulta dermatológica custa R$ 320 e o retorno em até 30 dias é gratuito. Quer que eu veja um horário?" },
      { from: "cliente", text: "Por enquanto só queria saber, obrigada!" },
    ],
  },
  {
    time: "08:40",
    title: "Convênio",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês atendem SulAmérica?" },
      { from: "assistente", text: "Atendemos sim! Tenho hoje às 16h ou amanhã às 9h40 com o Dr. Carlos. Qual prefere?" },
      { from: "cliente", text: "Amanhã 9h40" },
      { from: "assistente", text: "Marcado: amanhã às 9h40. Leve a carteirinha do convênio." },
    ],
  },
  {
    time: "09:30",
    title: "Remarcação",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Oi, é a Ana. Não vou conseguir ir na terça, dá pra trocar?" },
      { from: "assistente", text: "Claro, Ana! Posso passar para quinta às 10h ou sexta às 14h." },
      { from: "cliente", text: "Quinta às 10h" },
      { from: "assistente", text: "Pronto, remarcado para quinta às 10h." },
    ],
  },
  {
    time: "12:45",
    title: "Hora do almoço",
    outcome: "resolvido",
    chat: [
      { from: "cliente", text: "Onde vocês ficam? Tem estacionamento?" },
      { from: "assistente", text: "Rua das Flores, 120, sala 4, no Centro. O estacionamento ao lado tem convênio: a primeira hora é grátis." },
      { from: "cliente", text: "Perfeito, obrigado!" },
    ],
  },
  {
    time: "15:20",
    title: "Reclamação",
    outcome: "voce",
    chat: [
      { from: "cliente", text: "Fui atendido hoje e esperei 50 minutos. Isso não pode acontecer." },
      { from: "assistente", text: "Sinto muito pela espera, Roberto. Já passei sua mensagem para a equipe e alguém fala com você por aqui em instantes." },
    ],
  },
  {
    time: "19:10",
    title: "Depois do expediente",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês ainda estão abertos?" },
      { from: "assistente", text: "Hoje já encerramos. Quer que eu deixe um horário reservado para amanhã de manhã?" },
      { from: "cliente", text: "Quero!" },
      { from: "assistente", text: "Reservei amanhã às 8h30. Até lá!" },
    ],
  },
  {
    time: "22:05",
    title: "Tarde da noite",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês atendem sábado? Queria marcar uma consulta" },
      { from: "assistente", text: "Atendemos sábado das 8h às 12h. Tenho às 9h ou às 10h30. Qual prefere?" },
      { from: "cliente", text: "9h" },
      { from: "assistente", text: "Marcado: sábado às 9h. Te mando um lembrete na sexta." },
    ],
  },
];

const N = STEPS.length;

const OUTCOME: Record<Outcome, { label: string; icon: React.ElementType }> = {
  resolvido: { label: "Resolvido pela assistente", icon: Check },
  agendado: { label: "Marcado na agenda", icon: CalendarCheck },
  voce: { label: "Passou para você", icon: Hand },
};

function OutcomeTag({ outcome }: { outcome: Outcome }) {
  const o = OUTCOME[outcome];
  const Icon = o.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-bold", outcome === "voce" ? "text-grafite" : "text-brand-700")}>
      <Icon className="h-4 w-4" aria-hidden />
      {outcome === "voce" ? <span className="marca-texto">{o.label}</span> : o.label}
    </span>
  );
}

function Bubble({ m }: { m: Msg }) {
  return (
    <div className={cn("flex", m.from === "cliente" ? "justify-end" : "justify-start")}>
      <p className={cn("max-w-[86%] rounded-lg px-3 py-2 text-[0.875rem] leading-snug text-grafite shadow-sm", m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada")}>
        {m.text}
      </p>
    </div>
  );
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

// Todas as mensagens do dia numa fila só; cada uma sabe a que conversa pertence.
const THREAD = STEPS.flatMap((s, conv) => s.chat.map((m, k) => ({ m, conv, first: k === 0 })));
const M = THREAD.length;
const RANGES = STEPS.map((_, conv) => {
  const start = THREAD.findIndex((t) => t.conv === conv);
  return [start, start + STEPS[conv].chat.length - 1] as const;
});

export function DayStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLOListElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const msgRefs = useRef<(HTMLLIElement | null)[]>([]);
  const captionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      const id = setTimeout(() => setReduced(true), 0);
      return () => clearTimeout(id);
    }

    // A rolagem define um alvo; o desenho persegue o alvo a cada quadro.
    let target = 0;
    let current = 0;
    let raf = 0;
    let lastClock = -1;

    const readTarget = () => {
      const el = sectionRef.current;
      if (!el) return;
      const total = el.offsetHeight - window.innerHeight;
      target = clamp(-el.getBoundingClientRect().top / Math.max(total, 1), 0, 1);
    };

    const render = (p: number) => {
      // pos = quantas mensagens já chegaram (contínuo). A primeira já começa na tela.
      const pos = 1 + p * (M - 1);

      // Cada mensagem surge de baixo, crescendo um pouco, no seu trecho da rolagem.
      let lastBottom = 0;
      let prevBottom = 0;
      const j = clamp(Math.floor(pos - 1e-6), 0, M - 1);
      for (let k = 0; k < M; k++) {
        const el = msgRefs.current[k];
        if (!el) continue;
        const t = smooth(clamp((pos - k) / 0.55, 0, 1));
        el.style.opacity = String(t);
        el.style.transform = `translate3d(0, ${(1 - t) * 14}px, 0) scale(${0.94 + t * 0.06})`;
        if (k === j - 1) prevBottom = el.offsetTop + el.offsetHeight;
        if (k === j) lastBottom = el.offsetTop + el.offsetHeight;
      }

      // A tela acompanha a mensagem que está chegando, como no WhatsApp.
      const screenH = screenRef.current?.clientHeight ?? 0;
      const follow = smooth(clamp((pos - j) / 0.55, 0, 1));
      const bottom = j === 0 ? lastBottom : prevBottom + (lastBottom - prevBottom) * follow;
      const y = Math.max(0, bottom + 12 - screenH);
      if (threadRef.current) threadRef.current.style.transform = `translate3d(0, ${-y}px, 0)`;

      // Celular quase parado: só respira, inclinando de leve com a rolagem.
      const wide = window.innerWidth >= 1024;
      const wave = Math.sin(p * Math.PI * 2.5);
      if (phoneRef.current) {
        phoneRef.current.style.transform = wide
          ? `rotateY(${-14 + wave * 5}deg) rotateX(${5 + Math.cos(p * Math.PI * 2) * 2}deg) translate3d(0, ${wave * -8}px, 0)`
          : `rotateY(${wave * 6}deg) rotateX(4deg)`;
      }

      // Legenda de cada conversa entra e sai devagar, subindo.
      for (let c = 0; c < N; c++) {
        const cap = captionRefs.current[c];
        if (!cap) continue;
        const [a, b] = RANGES[c];
        const d = pos < a ? pos - a : pos > b + 1 ? pos - (b + 1) : 0;
        const o = clamp(1 - Math.abs(d) * 1.6, 0, 1);
        cap.style.opacity = String(o);
        cap.style.transform = `translate3d(0, ${-d * 36}px, 0)`;
        cap.style.visibility = o > 0 ? "visible" : "hidden";
      }

      const conv = THREAD[j].conv;
      if (conv !== lastClock && clockRef.current) {
        clockRef.current.textContent = STEPS[conv].time;
        lastClock = conv;
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };

    const tick = () => {
      const diff = target - current;
      current = Math.abs(diff) < 0.0002 ? target : current + diff * 0.1;
      render(current);
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      readTarget();
      if (!raf) raf = requestAnimationFrame(tick);
    };

    readTarget();
    current = target;
    render(current);
    // A fonte pode chegar depois e mudar a altura das mensagens.
    document.fonts?.ready.then(() => render(current));
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Leitores de tela recebem todas as conversas de uma vez, sem animação.
  const fullList = (
    <ol className="sr-only">
      {STEPS.map((s) => (
        <li key={s.time}>
          {s.time}, {s.title}: {s.chat.map((m) => `${m.from === "cliente" ? "Cliente" : "Assistente"}: ${m.text}`).join(" ")} {OUTCOME[s.outcome].label}.
        </li>
      ))}
    </ol>
  );

  if (reduced) {
    return (
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-20 pt-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.time} className="rounded-xl border border-pauta bg-folha p-4">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-2xl font-extrabold text-brand-700">{s.time}</span>
              <span className="text-sm"><OutcomeTag outcome={s.outcome} /></span>
            </p>
            <div className="mt-3 flex flex-col gap-2 rounded-lg bg-chat-fundo p-3">
              {s.chat.map((m, k) => <Bubble key={k} m={m} />)}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div ref={sectionRef} style={{ height: `${M * 24}vh` }} className="relative">
      {fullList}
      <div aria-hidden className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
        <div className="mx-auto flex h-full max-w-6xl flex-col items-center justify-center gap-6 px-5 sm:px-8 lg:flex-row lg:justify-between lg:gap-12">
          {/* Legendas: horário grande, título e o que aconteceu */}
          <div className="relative h-28 w-full max-w-md lg:h-72">
            {STEPS.map((s, c) => (
              <div
                key={s.time}
                ref={(el) => { captionRefs.current[c] = el; }}
                className="invisible absolute inset-x-0 top-0 text-center will-change-transform lg:top-1/2 lg:-translate-y-1/2 lg:text-left"
              >
                <p className="hidden text-[7rem] font-extrabold leading-[0.9] tracking-[-0.05em] text-brand-100 tabular-nums lg:block">
                  {s.time}
                </p>
                <p className="text-sm font-bold text-grafite-2 tabular-nums lg:hidden">{s.time}</p>
                <p className="mt-1 text-3xl font-extrabold tracking-[-0.02em] lg:mt-3 lg:text-4xl">{s.title}</p>
                <p className="mt-2 text-[0.9375rem]">
                  <OutcomeTag outcome={s.outcome} />
                </p>
              </div>
            ))}
          </div>

          {/* Celular */}
          <div className="[perspective:1400px] lg:mr-10">
            <div ref={phoneRef} className="w-[min(78vw,300px)] will-change-transform">
              <div className="overflow-hidden rounded-[34px] border-[7px] border-grafite bg-chat-fundo shadow-[0_40px_80px_-30px_rgb(17_29_71/0.55)]">
                <div className="flex items-center justify-between bg-[#075e54] px-5 pb-1 pt-2 text-[0.75rem] font-bold text-white tabular-nums">
                  <span ref={clockRef}>{STEPS[0].time}</span>
                  <span className="h-4 w-16 rounded-full bg-black/40" />
                  <span>5G</span>
                </div>
                <div className="flex items-center gap-3 bg-[#075e54] px-4 pb-3 pt-1 text-white">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-sm font-bold">BV</span>
                  <div>
                    <p className="text-sm font-bold">Clínica Bem Viver</p>
                    <p className="text-[0.6875rem] opacity-80">online agora</p>
                  </div>
                </div>
                <div ref={screenRef} className="relative h-[min(52vh,420px)] overflow-hidden">
                  <ol ref={threadRef} className="flex flex-col gap-2 p-3 will-change-transform">
                    {THREAD.map(({ m, conv, first }, k) => (
                      <li
                        key={k}
                        ref={(el) => { msgRefs.current[k] = el; }}
                        className="flex origin-bottom flex-col gap-2 opacity-0"
                      >
                        {first && (
                          <p className="mx-auto mt-2 rounded-md bg-folha/80 px-2 py-0.5 text-[0.6875rem] font-bold text-grafite-2 tabular-nums">
                            Hoje, {STEPS[conv].time}
                          </p>
                        )}
                        <Bubble m={m} />
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Andamento */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-pauta">
          <div ref={barRef} className="h-full origin-left bg-marca will-change-transform" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>
    </div>
  );
}
