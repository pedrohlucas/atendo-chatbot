"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Check, Hand } from "lucide-react";
import { cn } from "@/lib/utils";

// Cena guiada pela rolagem: um celular que gira a cada conversa, troca de lado
// da tela e recebe as mensagens conforme a pessoa rola. O horário de cada
// conversa aparece gigante no fundo. É o único momento animado da página.
//
// Movimento é escrito direto no DOM (requestAnimationFrame) para não
// re-renderizar o React a cada quadro; o React só muda quando troca a
// conversa ou o número de mensagens visíveis.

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

function Bubble({ m, visible = true }: { m: Msg; visible?: boolean }) {
  return (
    <li
      className={cn(
        "flex transition-[opacity,transform] duration-300 ease-out",
        m.from === "cliente" ? "justify-end" : "justify-start",
        visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
      )}
    >
      <p className={cn("max-w-[86%] rounded-lg px-3 py-2 text-[0.875rem] leading-snug text-grafite shadow-sm", m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada")}>
        {m.text}
      </p>
    </li>
  );
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * (3 - 2 * t); // smoothstep

export function DayStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const bigRef = useRef<HTMLParagraphElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(1);
  const [reduced, setReduced] = useState(false);
  const state = useRef({ active: 0, shown: 1 });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      const id = window.setTimeout(() => setReduced(true), 0);
      return () => clearTimeout(id);
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const section = sectionRef.current;
      const phone = phoneRef.current;
      if (!section || !phone) return;

      const r = section.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = clamp(-r.top / total, 0, 0.99999);
      const f = p * N;
      const i = Math.floor(f);
      const t = f - i; // andamento dentro da conversa atual (0 a 1)

      const wide = window.innerWidth >= 1024;
      const side = i % 2 === 0 ? 1 : -1; // direita, esquerda, direita...
      const amp = wide ? Math.min(window.innerWidth * 0.2, 300) : 0;

      // Entrada e saída: o celular gira de lado (90°) e volta com a próxima conversa.
      const enter = ease(clamp(t / 0.2, 0, 1));
      const exit = ease(clamp((t - 0.8) / 0.2, 0, 1));
      const isFirst = i === 0;
      const isLast = i === N - 1;
      const inAmt = isFirst ? 1 : enter;
      const outAmt = isLast ? 0 : exit;
      const rotY = (1 - inAmt) * 90 * side - outAmt * 90 * side;
      const presence = Math.min(inAmt, 1 - outAmt); // 0 nas trocas, 1 no meio

      const x = side * amp * (0.35 + 0.65 * presence);
      const tilt = (0.5 - t) * 10; // inclina enquanto rola
      const lift = (1 - presence) * 40;
      phone.style.transform = `translate3d(${x}px, ${lift}px, 0) rotateY(${rotY + side * -8 * presence}deg) rotateX(${tilt * 0.6}deg) rotateZ(${side * tilt * 0.35}deg)`;

      if (bigRef.current) {
        bigRef.current.style.transform = `translate3d(${(0.5 - t) * 24 * side}vw, 0, 0)`;
        bigRef.current.style.opacity = String(0.25 + 0.75 * presence);
      }
      if (captionRef.current) {
        const cx = wide ? -side * amp * 1.15 : 0;
        captionRef.current.style.transform = `translate3d(${cx}px, ${(1 - presence) * 24}px, 0)`;
        captionRef.current.style.opacity = String(presence);
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;

      // Mensagens chegam conforme a rolagem avança dentro da conversa.
      const count = STEPS[i].chat.length;
      const nextShown = clamp(Math.floor(((t - 0.12) / 0.62) * count) + 1, 1, count);
      if (i !== state.current.active) {
        state.current.active = i;
        setActive(i);
      }
      if (nextShown !== state.current.shown) {
        state.current.shown = nextShown;
        setShown(nextShown);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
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
            <ol className="mt-3 flex flex-col gap-2 rounded-lg bg-chat-fundo p-3">
              {s.chat.map((m, k) => <Bubble key={k} m={m} />)}
            </ol>
          </div>
        ))}
      </div>
    );
  }

  const step = STEPS[active];

  return (
    <div ref={sectionRef} style={{ height: `${N * 110}vh` }} className="relative">
      {fullList}
      <div aria-hidden className="sticky top-16 flex h-[calc(100vh-4rem)] items-center justify-center overflow-hidden [perspective:1400px]">
        {/* Horário gigante no fundo */}
        <p
          ref={bigRef}
          className="pointer-events-none absolute select-none text-[34vw] font-extrabold leading-none tracking-[-0.05em] text-brand-50 tabular-nums will-change-transform lg:text-[24vw]"
        >
          {step.time}
        </p>

        {/* Legenda do outro lado do celular */}
        <div ref={captionRef} className="absolute top-6 z-10 w-[min(86vw,340px)] text-center will-change-transform lg:top-auto lg:text-left">
          <p className="text-3xl font-extrabold tracking-[-0.02em] lg:text-4xl">{step.title}</p>
          <p className="mt-2 text-[0.9375rem]">
            <OutcomeTag outcome={step.outcome} />
          </p>
        </div>

        {/* Celular */}
        <div
          ref={phoneRef}
          className="relative mt-16 w-[min(78vw,300px)] will-change-transform [transform-style:preserve-3d] lg:mt-0"
        >
          <div className="overflow-hidden rounded-[34px] border-[7px] border-grafite bg-chat-fundo shadow-[0_40px_80px_-30px_rgb(17_29_71/0.55)]">
            <div className="flex items-center justify-between bg-[#075e54] px-5 pb-1 pt-2 text-[0.75rem] font-bold text-white tabular-nums">
              <span>{step.time}</span>
              <span className="h-4 w-16 rounded-full bg-black/40" />
              <span>5G</span>
            </div>
            <div className="flex items-center gap-3 bg-[#075e54] px-4 pb-3 pt-1 text-white">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">🩺</span>
              <div>
                <p className="text-sm font-bold">Clínica Bem Viver</p>
                <p className="text-[0.6875rem] opacity-80">online agora</p>
              </div>
            </div>
            <ol key={active} className="flex h-[min(56vh,440px)] flex-col justify-end gap-2 p-3">
              {step.chat.map((m, k) => (
                <Bubble key={k} m={m} visible={k < shown} />
              ))}
            </ol>
          </div>
        </div>

        {/* Andamento do dia */}
        <div className="absolute inset-x-0 bottom-0 h-1 bg-pauta">
          <div ref={barRef} className="h-full origin-left bg-marca will-change-transform" style={{ transform: "scaleX(0)" }} />
        </div>
      </div>
    </div>
  );
}
