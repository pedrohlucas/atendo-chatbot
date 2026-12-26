import { Play } from "lucide-react";
import { LogoSimbolo } from "@/components/logo";

// Três coisas que a assistente faz além de responder texto: entende áudio,
// lembra o cliente na véspera e avisa o dono no celular. Cada uma vem com a
// cena que a pessoa reconhece do próprio WhatsApp.

const ONDAS = [5, 9, 14, 8, 16, 11, 6, 13, 18, 10, 7, 15, 9, 12, 6, 10, 14, 8, 5, 9];

function Balao({ de, children }: { de: "cliente" | "assistente"; children: React.ReactNode }) {
  return (
    <div className={de === "cliente" ? "flex justify-end" : "flex justify-start"}>
      <div
        className={`max-w-[88%] rounded-lg px-3 py-2 text-[0.875rem] leading-snug text-grafite shadow-sm ${
          de === "cliente" ? "rounded-br-sm bg-chat-saida" : "rounded-bl-sm bg-chat-entrada"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function CenaAudio() {
  return (
    <div className="flex h-full flex-col justify-center gap-2 rounded-[10px] bg-chat-fundo p-4 ring-1 ring-pauta" aria-hidden>
      <Balao de="cliente">
        <span className="flex items-center gap-2.5 py-0.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-sobre-tinta"><Play className="h-3.5 w-3.5 translate-x-px" /></span>
          <span className="flex h-5 items-center gap-[3px]">
            {ONDAS.map((h, i) => <span key={i} className="w-[3px] rounded-full bg-grafite-2/70" style={{ height: h }} />)}
          </span>
          <span className="text-[0.75rem] text-chat-hora">0:09</span>
        </span>
      </Balao>
      <p className="px-1 text-[0.8125rem] italic text-grafite-2">“Oi, tem horário sábado de manhã pra limpeza?”</p>
      <Balao de="assistente">Tem sim! Sábado às 9h ou às 10h30. Qual prefere?</Balao>
    </div>
  );
}

function CenaLembrete() {
  return (
    <div className="flex h-full flex-col justify-center gap-2 rounded-[10px] bg-chat-fundo p-4 ring-1 ring-pauta" aria-hidden>
      <Balao de="assistente">Olá, Ana! Passando para lembrar do seu horário de limpeza amanhã, às 14:30. Se precisar remarcar, é só responder.</Balao>
      <Balao de="cliente">Confirmado, obrigada! 👍</Balao>
    </div>
  );
}

function CenaAviso() {
  return (
    <div className="flex h-full items-center rounded-[10px] bg-[#1d2b2a] p-4 ring-1 ring-pauta" aria-hidden>
      <div className="w-full rounded-xl bg-white/90 p-3 text-[#182a29] shadow-lg backdrop-blur">
        <p className="flex items-center gap-2 text-[0.75rem] text-[#4c5a58]">
          <LogoSimbolo className="h-4 w-4" rotulo={false} /> Atenddo <span className="ml-auto">agora</span>
        </p>
        <p className="mt-1.5 text-[0.875rem] font-bold">Marina Costa precisa de você</p>
        <p className="text-[0.8125rem] text-[#4c5a58]">Quer remarcar para depois das 18h</p>
      </div>
    </div>
  );
}

const ITENS = [
  { titulo: "Entende áudio", texto: "O cliente manda áudio, ela ouve e responde por escrito. No painel, você lê o que foi falado.", Cena: CenaAudio },
  { titulo: "Lembra na véspera", texto: "Quem tem horário amanhã recebe um lembrete de manhã. Menos gente esquece, menos cadeira vazia.", Cena: CenaLembrete },
  { titulo: "Te chama no celular", texto: "Quando um cliente precisa de uma pessoa, chega um aviso no seu celular ou computador.", Cena: CenaAviso },
];

export function AlemDeResponder() {
  return (
    <section aria-labelledby="alem-titulo" className="border-t border-pauta">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <h2 id="alem-titulo" className="max-w-[24ch] text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
          Ela faz mais do que responder texto
        </h2>
        <ul className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
          {ITENS.map(({ titulo, texto, Cena }) => (
            <li key={titulo} className="flex flex-col">
              <div className="h-[216px]"><Cena /></div>
              <h3 className="mt-5 text-lg font-extrabold">{titulo}</h3>
              <p className="mt-1.5 max-w-[36ch] text-pretty text-grafite-2">{texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
