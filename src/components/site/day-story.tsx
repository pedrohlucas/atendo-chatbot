"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Check, Hand } from "lucide-react";
import { cn } from "@/lib/utils";

// Cena guiada pela rolagem: um celular que passeia de um lado ao outro da tela,
// girando suavemente, enquanto a conversa rola dentro dele. É o único momento
// animado da página.
//
// Tudo é contínuo: a rolagem define um alvo e o desenho persegue esse alvo a
// cada quadro (requestAnimationFrame), escrevendo direto no DOM. O React não
// re-renderiza durante a rolagem.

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
    <li className={cn("flex", m.from === "cliente" ? "justify-end" : "justify-start")}>
      <p className={cn("max-w-[86%] rounded-lg px-3 py-2 text-[0.875rem] leading-snug text-grafite shadow-sm", m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada")}>
        {m.text}
      </p>
    </li>
  );
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

export function DayStory() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLOListElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const captionRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bigRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) {
      const id = setTimeout(() => setReduced(true), 0);
      return () => clearTimeout(id);
    }

    // Onde a conversa i termina dentro da linha do tempo do celular.
    let anchors: number[] = [];
    const measure = () => {
      const thread = threadRef.current;
      const screen = screenRef.current;
      if (!thread || !screen) return;
      const h = screen.clientHeight;
      anchors = Array.from(thread.querySelectorAll<HTMLElement>("[data-conversa]")).map(
        (el) => el.offsetTop + el.offsetHeight - h + 12,
      );
    };

    // A rolagem vira um alvo; o valor mostrado persegue o alvo a cada quadro.
    // É isso que tira os "degraus" da roda do mouse.
    let target = 0;
    let current = -1;
    let raf = 0;
    let lastClock = -1;

    const readTarget = () => {
      const el = sectionRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = el.offsetHeight - window.innerHeight;
      target = clamp(-r.top / Math.max(total, 1), 0, 1);
    };

    const render = (p: number) => {
      // Mede a cada quadro: a altura das mensagens muda quando a fonte termina de carregar.
      measure();
      const wide = window.innerWidth >= 1024;
      const amp = wide ? Math.min(window.innerWidth * 0.2, 300) : 0;
      const f = p * (N - 1); // posição contínua entre as conversas

      // Linha do tempo: fica um tempo parada em cada conversa e desliza até a próxima.
      const i = Math.floor(f);
      const frac = f - i;
      const move = smooth(clamp((frac - 0.35) / 0.65, 0, 1));
      const a = anchors[i] ?? 0;
      const b = anchors[Math.min(i + 1, N - 1)] ?? a;
      const y = a + (b - a) * move;
      if (threadRef.current) threadRef.current.style.transform = `translate3d(0, ${-y}px, 0)`;

      // Celular: vai de um lado ao outro e gira acompanhando o caminho, sem parar de perfil.
      const x = amp * Math.cos(f * Math.PI) * -1;
      const ry = -Math.sin(f * Math.PI) * (wide ? 24 : 14) - (wide ? (x / amp) * 10 : 0);
      const rz = Math.sin(f * Math.PI * 0.5) * 2.5;
      const lift = Math.abs(Math.sin(f * Math.PI)) * -14;
      if (phoneRef.current) {
        phoneRef.current.style.transform = `translate3d(${x}px, ${lift}px, 0) rotateY(${ry}deg) rotateX(${4 - Math.abs(Math.sin(f * Math.PI)) * 4}deg) rotateZ(${rz}deg)`;
      }

      // Títulos e horários se cruzam, sem troca seca.
      for (let k = 0; k < N; k++) {
        const d = f - k;
        const o = clamp(1 - Math.abs(d) * 2.4, 0, 1);
        const cap = captionRefs.current[k];
        if (cap) {
          cap.style.opacity = String(o);
          cap.style.transform = `translate3d(${-x * (wide ? 1.35 : 0)}px, ${-d * 60}px, 0)`;
          cap.style.visibility = o > 0 ? "visible" : "hidden";
        }
        const big = bigRefs.current[k];
        if (big) {
          const ob = clamp(1 - Math.abs(d) * 1.6, 0, 1);
          big.style.opacity = String(ob);
          big.style.transform = `translate3d(${-d * 18}vw, 0, 0)`;
          big.style.visibility = ob > 0 ? "visible" : "hidden";
        }
      }

      const nearest = clamp(Math.round(f), 0, N - 1);
      if (nearest !== lastClock && clockRef.current) {
        clockRef.current.textContent = STEPS[nearest].time;
        lastClock = nearest;
      }
      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };

    const tick = () => {
      const diff = target - current;
      current = Math.abs(diff) < 0.0002 ? target : current + diff * 0.09;
      render(current);
      raf = current === target ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      readTarget();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onResize = () => {
      measure();
      wake();
      render(current);
    };

    measure();
    readTarget();
    current = target;
    render(current);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", onResize);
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

  return (
    <div ref={sectionRef} style={{ height: `${N * 90}vh` }} className="relative">
      {fullList}
      <div aria-hidden className="sticky top-16 flex h-[calc(100vh-4rem)] items-center justify-center overflow-hidden [perspective:1600px]">
        {/* Horários gigantes no fundo, um cruzando o outro */}
        {STEPS.map((s, k) => (
          <p
            key={s.time}
            ref={(el) => { bigRefs.current[k] = el; }}
            className="pointer-events-none invisible absolute select-none text-[34vw] font-extrabold leading-none tracking-[-0.05em] text-brand-50 tabular-nums will-change-transform lg:text-[22vw]"
          >
            {s.time}
          </p>
        ))}

        {/* Legendas do outro lado do celular */}
        {STEPS.map((s, k) => (
          <div
            key={s.time}
            ref={(el) => { captionRefs.current[k] = el; }}
            className="invisible absolute top-6 z-10 w-[min(86vw,340px)] text-center will-change-transform lg:top-auto lg:text-left"
          >
            <p className="text-3xl font-extrabold tracking-[-0.02em] lg:text-4xl">{s.title}</p>
            <p className="mt-2 text-[0.9375rem]">
              <OutcomeTag outcome={s.outcome} />
            </p>
          </div>
        ))}

        {/* Celular */}
        <div ref={phoneRef} className="relative mt-16 w-[min(78vw,300px)] will-change-transform lg:mt-0">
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
                {STEPS.map((s) => (
                  <li key={s.time} data-conversa className="flex flex-col gap-2">
                    <p className="mx-auto my-1 rounded-md bg-folha/80 px-2 py-0.5 text-[0.6875rem] font-bold text-grafite-2 tabular-nums">
                      Hoje, {s.time}
                    </p>
                    <ol className="flex flex-col gap-2">
                      {s.chat.map((m, k) => <Bubble key={k} m={m} />)}
                    </ol>
                  </li>
                ))}
              </ol>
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
