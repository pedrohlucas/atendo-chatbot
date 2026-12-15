"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarCheck, Check, Hand } from "lucide-react";
import { cn } from "@/lib/utils";

// "Um dia de trabalho da assistente", contado pela rolagem.
// No desktop, o celular fica fixo e mostra a conversa do horário que está
// no meio da tela; o relógio do topo avança conforme o dia passa.
// No celular, cada conversa aparece logo abaixo do seu horário.

type Outcome = "resolvido" | "agendado" | "voce";
type Msg = { from: "cliente" | "assistente"; text: string };

const STEPS: { time: string; title: string; text: string; outcome: Outcome; chat: Msg[] }[] = [
  {
    time: "07:12",
    title: "Antes de a recepção abrir",
    text: "A primeira pergunta do dia chega cedo. Ela responde com os preços que você cadastrou.",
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
    text: "A pergunta que mais chega. Ela sabe quais convênios você aceita e já oferece horário.",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês atendem SulAmérica?" },
      { from: "assistente", text: "Atendemos sim! Tenho hoje às 16h ou amanhã às 9h40 com o Dr. Carlos. Qual prefere?" },
      { from: "cliente", text: "Amanhã 9h40" },
      { from: "assistente", text: "Marcado: amanhã às 9h40 com o Dr. Carlos. Leve a carteirinha do convênio." },
    ],
  },
  {
    time: "09:30",
    title: "Remarcação sem ligação",
    text: "Mudar o horário não ocupa mais o telefone da recepção.",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Oi, é a Ana. Não vou conseguir ir na terça, dá pra trocar?" },
      { from: "assistente", text: "Claro, Ana! Posso passar para quinta às 10h ou sexta às 14h." },
      { from: "cliente", text: "Quinta às 10h" },
      { from: "assistente", text: "Pronto, remarcado para quinta às 10h. O horário de terça foi liberado." },
    ],
  },
  {
    time: "12:45",
    title: "Na hora do almoço",
    text: "A recepção saiu para almoçar. O WhatsApp continua respondendo.",
    outcome: "resolvido",
    chat: [
      { from: "cliente", text: "Onde vocês ficam? Tem estacionamento?" },
      { from: "assistente", text: "Ficamos na Rua das Flores, 120, sala 4, no Centro. O estacionamento ao lado tem convênio com a clínica: a primeira hora é grátis." },
    ],
  },
  {
    time: "15:20",
    title: "Quando precisa de você",
    text: "Reclamação, urgência ou assunto fora do que ela sabe: ela avisa o cliente e passa a conversa para a equipe, com o resumo.",
    outcome: "voce",
    chat: [
      { from: "cliente", text: "Fui atendido hoje e esperei 50 minutos. Isso não pode acontecer." },
      { from: "assistente", text: "Sinto muito pela espera, Roberto. Já passei sua mensagem para a equipe e alguém vai falar com você por aqui em instantes." },
    ],
  },
  {
    time: "19:10",
    title: "Depois do expediente",
    text: "A clínica fechou, mas a pergunta não espera até amanhã.",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês ainda estão abertos?" },
      { from: "assistente", text: "Hoje já encerramos, atendemos de segunda a sexta das 8h às 18h. Quer que eu deixe um horário reservado para amanhã?" },
      { from: "cliente", text: "Quero, de manhã" },
      { from: "assistente", text: "Reservei amanhã às 8h30. Até lá!" },
    ],
  },
  {
    time: "22:05",
    title: "Tarde da noite",
    text: "A agenda de sábado ganha mais um horário enquanto todo mundo dorme.",
    outcome: "agendado",
    chat: [
      { from: "cliente", text: "Vocês atendem sábado? Queria marcar uma consulta" },
      { from: "assistente", text: "Atendemos sábado das 8h às 12h. Tenho às 9h ou às 10h30. Qual prefere?" },
      { from: "cliente", text: "9h" },
      { from: "assistente", text: "Marcado: sábado às 9h. Te mando um lembrete na sexta." },
    ],
  },
];

const OUTCOME: Record<Outcome, { label: string; icon: React.ElementType }> = {
  resolvido: { label: "Resolvido pela assistente", icon: Check },
  agendado: { label: "Marcado na agenda", icon: CalendarCheck },
  voce: { label: "Passou para você", icon: Hand },
};

function OutcomeTag({ outcome }: { outcome: Outcome }) {
  const o = OUTCOME[outcome];
  const Icon = o.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm font-bold", outcome === "voce" ? "text-grafite" : "text-brand-700")}>
      <Icon className="h-4 w-4" aria-hidden />
      {outcome === "voce" ? <span className="marca-texto">{o.label}</span> : o.label}
    </span>
  );
}

function Chat({ messages, animate }: { messages: Msg[]; animate?: boolean }) {
  return (
    <ol className="flex flex-col gap-2">
      {messages.map((m, i) => (
        <li
          key={i}
          className={cn("flex", m.from === "cliente" ? "justify-end" : "justify-start", animate && "animate-[balao_400ms_ease-out_both]")}
          style={animate ? { animationDelay: `${i * 260}ms` } : undefined}
        >
          <p className={cn("max-w-[85%] rounded-lg px-3 py-2 text-[0.9375rem] leading-snug text-grafite shadow-sm", m.from === "cliente" ? "bg-chat-saida" : "bg-chat-entrada")}>
            {m.text}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function DayStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  // O passo ativo é o que cruza a faixa do meio da tela.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const step = STEPS[active];
  const progress = ((active + 1) / STEPS.length) * 100;

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
      <ol className="border-t-2 border-grafite">
        {STEPS.map((s, i) => (
          <li
            key={s.time}
            ref={(el) => {
              refs.current[i] = el;
            }}
            data-step={i}
            aria-current={i === active ? "step" : undefined}
            className="grid grid-cols-[4.5rem_1fr] border-b border-pauta lg:min-h-[62vh] lg:items-center"
          >
            <span
              className={cn(
                "self-stretch border-r border-red-200 py-6 pr-4 text-right font-bold transition-colors duration-300 lg:pt-0 lg:flex lg:items-center lg:justify-end",
                i === active ? "text-brand-700" : "text-brand-700 lg:text-slate-400",
              )}
            >
              {s.time}
            </span>
            <div className={cn("py-6 pl-5 transition-opacity duration-300", i === active ? "opacity-100" : "lg:opacity-40")}>
              <h3 className="text-xl font-extrabold">{s.title}</h3>
              <p className="mt-2 max-w-[46ch] text-pretty text-[1.0625rem] leading-relaxed text-grafite-2">{s.text}</p>
              <p className="mt-3">
                <OutcomeTag outcome={s.outcome} />
              </p>
              {/* No celular, a conversa vem logo abaixo do horário. */}
              <div className="mt-4 rounded-xl bg-chat-fundo p-3 lg:hidden">
                <Chat messages={s.chat} />
              </div>
            </div>
          </li>
        ))}
      </ol>

      {/* Desktop: celular fixo que acompanha a rolagem */}
      <div className="hidden lg:block">
        <div className="sticky top-24">
          <div className="overflow-hidden rounded-[28px] border-[6px] border-grafite bg-chat-fundo shadow-[0_30px_70px_-35px_rgb(17_29_71/0.55)]">
            <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-lg" aria-hidden>🩺</span>
              <div className="flex-1">
                <p className="text-sm font-bold">Clínica Bem Viver</p>
                <p className="text-xs opacity-80">online agora</p>
              </div>
              <p className="text-2xl font-extrabold tabular-nums tracking-tight" aria-label={`Horário: ${step.time}`}>
                {step.time}
              </p>
            </div>
            <div className="h-1 bg-black/10" aria-hidden>
              <div className="h-full bg-marca transition-[width] duration-500" style={{ width: `${progress}%` }} />
            </div>
            <div className="flex h-[420px] flex-col justify-end p-4" aria-live="polite">
              {/* key reinicia a animação dos balões a cada horário */}
              <Chat key={active} messages={step.chat} animate />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between">
            <OutcomeTag outcome={step.outcome} />
            <span className="text-sm text-grafite-2">
              {active + 1} de {STEPS.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
