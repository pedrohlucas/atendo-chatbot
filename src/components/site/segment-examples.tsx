"use client";

import { useState } from "react";
import { SEGMENTS } from "@/lib/knowledge-schema";
import type { SegmentId } from "@/lib/types";
import { cn } from "@/lib/utils";

// Duas trocas por segmento: uma dúvida comum e um pedido de agendamento ou caso
// que ela passa para a equipe.
const EXAMPLES: Record<Exclude<SegmentId, "outro">, { q: string; a: string }[]> = {
  clinica: [
    { q: "Vocês aceitam Unimed? Queria marcar com clínico geral.", a: "Aceitamos sim! Tenho quinta às 14h ou sexta às 9h40 com o Dr. Carlos. Qual fica melhor?" },
    { q: "Preciso levar algum exame?", a: "Se tiver exames dos últimos 6 meses, pode trazer. Não precisa de jejum para a consulta." },
  ],
  odontologia: [
    { q: "Quanto custa o clareamento?", a: "O clareamento começa em R$ 800 e o valor exato sai na avaliação, que custa R$ 120. Quer marcar a avaliação?" },
    { q: "Quebrei um dente agora, vocês atendem urgência?", a: "Sinto muito! Vou avisar a Dra. Paula agora mesmo para ver um encaixe hoje. Já te respondo por aqui." },
  ],
  advocacia: [
    { q: "Fui demitido sem justa causa, vocês podem me ajudar?", a: "Podemos conversar sobre o seu caso. A consulta inicial custa R$ 300 e pode ser online. Quer ver um horário esta semana?" },
    { q: "Quanto tempo demora um processo trabalhista?", a: "Isso depende de cada caso, então quem pode te orientar é a Dra. Helena na consulta. Quer que eu marque?" },
  ],
  estetica: [
    { q: "Quanto é a limpeza de pele? Dá pra pagar no cartão?", a: "A limpeza de pele custa R$ 180 e dura 1 hora. Aceitamos Pix e cartão em até 3x. Quer agendar?" },
    { q: "Tem horário sábado de manhã?", a: "Tem sim! Sábado às 9h ou às 10h30. Qual prefere?" },
  ],
  contabilidade: [
    { q: "Quero abrir um MEI, vocês fazem?", a: "Fazemos sim! A reunião de diagnóstico é gratuita e leva 45 minutos. Prefere presencial ou online?" },
    { q: "Até quando entrego o imposto de renda?", a: "O prazo costuma terminar no fim de maio. Se quiser que a gente faça a sua declaração, posso marcar uma conversa para começar com folga." },
  ],
  petshop: [
    { q: "Tem horário pra banho amanhã? É um golden.", a: "Tem sim! Para porte grande, o banho fica R$ 90. Tenho amanhã às 10h ou às 15h." },
    { q: "Vocês buscam o cachorro em casa?", a: "Buscamos sim, num raio de 5 km, por R$ 20 ida e volta. Quer incluir no agendamento?" },
  ],
};

const OPTIONS = SEGMENTS.filter((s) => s.id !== "outro");

export function SegmentExamples() {
  const [active, setActive] = useState<Exclude<SegmentId, "outro">>("clinica");
  const exchanges = EXAMPLES[active];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
      <div role="group" aria-label="Tipo de negócio" className="flex flex-wrap gap-2">
        {OPTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={active === s.id}
            onClick={() => setActive(s.id as Exclude<SegmentId, "outro">)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[0.9375rem] transition-colors",
              active === s.id ? "border-brand-600 bg-brand-600 font-bold text-sobre-tinta" : "border-pauta bg-folha text-grafite hover:border-brand-200",
            )}
          >
            <span aria-hidden>{s.emoji}</span>
            {s.label}
          </button>
        ))}
      </div>

      <ol aria-live="polite" aria-label="Conversa de exemplo" className="space-y-2 rounded-2xl bg-chat-fundo p-4">
        {exchanges.flatMap((ex, i) => [
          <li key={`q${i}`} className="flex justify-end">
            <p className="max-w-[85%] rounded-lg bg-chat-saida px-3 py-2 text-[0.9375rem] text-grafite shadow-sm">{ex.q}</p>
          </li>,
          <li key={`a${i}`} className="flex justify-start">
            <p className="max-w-[85%] rounded-lg bg-chat-entrada px-3 py-2 text-[0.9375rem] text-grafite shadow-sm">{ex.a}</p>
          </li>,
        ])}
      </ol>
    </div>
  );
}
