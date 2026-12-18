// Dados de demonstração. Servem para o painel parecer "vivo" enquanto o motor
// (WhatsApp + IA) não existe. Serão substituídos por dados reais da API.

import type { Appointment, BotPersona, Conversation, KnowledgeBase, Message } from "./types";
import { DEFAULT_HOURS } from "./knowledge-schema";
import { uid } from "./utils";

export const DEMO_KNOWLEDGE: KnowledgeBase = {
  businessName: "Clínica Bem Viver",
  segment: "clinica",
  description:
    "Clínica de clínica geral e dermatologia no centro da cidade, com atendimento particular e por convênio. Foco em atendimento humano e pontualidade.",
  address: "Rua das Flores, 120 — sala 4, Centro",
  phone: "(11) 98765-4321",
  website: "",
  services: [
    { id: uid(), name: "Consulta clínica geral", price: "R$ 250", durationMin: 30, description: "" },
    { id: uid(), name: "Consulta dermatológica", price: "R$ 320", durationMin: 40, description: "" },
    { id: uid(), name: "Retorno", price: "Gratuito em até 30 dias", durationMin: 20, description: "" },
  ],
  hours: DEFAULT_HOURS.map((d, i) => (i === 6 ? { open: true, start: "08:00", end: "12:00" } : { ...d })),
  faqs: [
    { id: uid(), question: "Vocês aceitam convênio?", answer: "Sim: Unimed, Bradesco Saúde e SulAmérica." },
    { id: uid(), question: "Tem estacionamento?", answer: "Temos convênio com o estacionamento ao lado (1h grátis)." },
    { id: uid(), question: "Quais formas de pagamento?", answer: "Pix, dinheiro e cartão (até 3x sem juros)." },
  ],
  policies: "Cancelamentos com no mínimo 24h de antecedência. Atrasos acima de 15 min podem precisar ser remarcados.",
  updatedAt: null,
};

export const DEMO_PERSONA: BotPersona = {
  name: "Lia",
  avatar: "👩‍⚕️",
  color: "#059669",
  tone: "amigavel",
  greeting: "Oi! Eu sou a Lia, assistente virtual da Clínica Bem Viver. Como posso te ajudar hoje?",
  useEmojis: true,
  allowedTopics: ["Preços e serviços", "Horários de funcionamento", "Agendamentos", "Convênios", "Localização"],
  forbiddenTopics: ["Diagnósticos ou orientação médica", "Receitas de medicamentos", "Descontos não autorizados"],
  handoffRule: "Quando o cliente pedir para falar com uma pessoa, relatar urgência ou fizer reclamação.",
  updatedAt: null,
};

const FIRST_NAMES = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Gabriela", "Henrique", "Isabela", "João", "Karina", "Lucas", "Marina", "Nicolas", "Olívia", "Paulo", "Renata", "Sérgio", "Tatiane", "Vítor"];
const LAST_NAMES = ["Silva", "Souza", "Oliveira", "Santos", "Lima", "Costa", "Pereira", "Almeida", "Ribeiro", "Martins"];

// Roteiros curtos para popular o histórico.
const SCRIPTS: { tags: string[]; lines: [Message["from"], string][] }[] = [
  {
    tags: ["preço"],
    lines: [
      ["cliente", "Oi, quanto custa a consulta?"],
      ["bot", "Oi! 😊 A consulta clínica geral custa R$ 250 e a dermatológica R$ 320. Quer agendar?"],
      ["cliente", "Vou ver e te falo, obrigado"],
      ["bot", "Combinado! Qualquer coisa é só chamar."],
    ],
  },
  {
    tags: ["agendamento"],
    lines: [
      ["cliente", "Boa tarde, queria marcar uma consulta"],
      ["bot", "Boa tarde! Tenho horários amanhã às 9h, 10h30 e 15h. Qual prefere?"],
      ["cliente", "10h30"],
      ["bot", "Pronto, agendado para amanhã às 10h30 ✅ Te mando um lembrete no dia."],
    ],
  },
  {
    tags: ["convênio"],
    lines: [
      ["cliente", "Vocês atendem Unimed?"],
      ["bot", "Atendemos sim! Aceitamos Unimed, Bradesco Saúde e SulAmérica."],
    ],
  },
  {
    tags: ["horário"],
    lines: [
      ["cliente", "Que horas vocês abrem sábado?"],
      ["bot", "No sábado atendemos das 8h às 12h. 🙂"],
    ],
  },
  {
    tags: ["localização"],
    lines: [
      ["cliente", "Qual o endereço?"],
      ["bot", "Ficamos na Rua das Flores, 120 — sala 4, Centro. Temos convênio com o estacionamento ao lado."],
      ["cliente", "Ótimo, obrigada!"],
    ],
  },
  {
    tags: ["remarcação", "agendamento"],
    lines: [
      ["cliente", "Preciso remarcar minha consulta de quinta"],
      ["bot", "Sem problemas! Posso te oferecer sexta às 14h ou segunda às 9h."],
      ["cliente", "Segunda às 9h"],
      ["bot", "Remarcado para segunda às 9h ✅"],
    ],
  },
];

function pick<T>(arr: readonly T[], seed: number) {
  return arr[Math.abs(seed) % arr.length];
}

// Distribuição de horários com picos de manhã e no começo da tarde,
// para o relatório de horário de pico ter algo realista.
const HOUR_WEIGHTS = [0, 0, 0, 0, 0, 0, 1, 2, 5, 8, 9, 7, 4, 5, 7, 6, 5, 4, 3, 3, 2, 2, 1, 0];
function weightedHour(r: number) {
  const total = HOUR_WEIGHTS.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let h = 0; h < 24; h++) {
    x -= HOUR_WEIGHTS[h];
    if (x <= 0) return h;
  }
  return 10;
}

export function buildDemoConversations(now = new Date()): Conversation[] {
  const list: Conversation[] = [];

  // Conversas recentes e "abertas" para a caixa de entrada.
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
  list.push({
    id: uid(),
    contactName: "Marina Costa",
    phone: "(11) 99812-3344",
    status: "humano",
    unread: 2,
    tags: ["reclamação"],
    messages: [
      { id: uid(), from: "cliente", text: "Oi, fui atendida ontem e o médico atrasou 40 minutos", at: minutesAgo(18) },
      { id: uid(), from: "bot", text: "Sinto muito pelo ocorrido, Marina. Vou te passar para alguém da equipe agora mesmo.", at: minutesAgo(17) },
      { id: uid(), from: "cliente", text: "Ok, aguardo", at: minutesAgo(16) },
      { id: uid(), from: "cliente", text: "Alguém?", at: minutesAgo(4) },
    ],
  });
  list.push({
    id: uid(),
    contactName: "Lucas Almeida",
    phone: "(11) 97455-1020",
    status: "bot",
    unread: 1,
    tags: ["agendamento"],
    messages: [
      { id: uid(), from: "cliente", text: "Bom dia! Tem horário pra dermatologista essa semana?", at: minutesAgo(9) },
      { id: uid(), from: "bot", text: "Bom dia, Lucas! Tenho quinta às 14h ou sexta às 9h40. Qual fica melhor?", at: minutesAgo(9) },
      { id: uid(), from: "cliente", text: "Quinta às 14h por favor", at: minutesAgo(2) },
    ],
  });

  // Histórico dos últimos 30 dias.
  let seed = 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  for (let i = 0; i < 140; i++) {
    const daysAgo = Math.floor(rand() * 30);
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    if (day.getDay() === 0 && rand() < 0.85) continue; // domingo quase sem movimento
    day.setHours(weightedHour(rand()), Math.floor(rand() * 60), 0, 0);
    if (day > now) day.setTime(now.getTime() - (i + 30) * 60000);

    const script = pick(SCRIPTS, Math.floor(rand() * 1000));
    const name = `${pick(FIRST_NAMES, Math.floor(rand() * 1000))} ${pick(LAST_NAMES, Math.floor(rand() * 1000))}`;
    let t = day.getTime();
    // Conversas antigas que foram para a equipe já estão resolvidas.
    const handedOff = rand() < 0.08;
    list.push({
      id: uid(),
      contactName: name,
      phone: `(11) 9${Math.floor(1000 + rand() * 8999)}-${Math.floor(1000 + rand() * 8999)}`,
      status: "encerrada",
      unread: 0,
      tags: script.tags,
      messages: [
        ...script.lines.map(([from, text]) => {
          t += (from === "bot" ? 0.3 : 1 + rand() * 3) * 60000;
          return { id: uid(), from, text, at: new Date(t).toISOString() };
        }),
        ...(handedOff
          ? [{ id: uid(), from: "atendente" as const, text: "Oi! Aqui é da equipe, posso te ajudar com mais alguma coisa?", at: new Date(t + 600000).toISOString() }]
          : []),
      ],
    });
  }

  return list.sort((a, b) => lastAt(b).localeCompare(lastAt(a)));
}

export function lastAt(c: Conversation) {
  return c.messages[c.messages.length - 1]?.at ?? "";
}

export function buildDemoAppointments(now = new Date()): Appointment[] {
  const services = DEMO_KNOWLEDGE.services;
  const list: Appointment[] = [];
  const slots = ["08:30", "09:00", "10:30", "11:00", "14:00", "15:30", "16:00", "17:00"];
  let n = 0;
  for (let d = -7; d <= 14; d++) {
    const day = new Date(now);
    day.setDate(day.getDate() + d);
    if (day.getDay() === 0) continue;
    const count = day.getDay() === 6 ? 2 : 3 + (Math.abs(d) % 3);
    for (let k = 0; k < count; k++) {
      n++;
      const [h, m] = slots[(n * 3 + k) % slots.length].split(":").map(Number);
      if (day.getDay() === 6 && h >= 12) continue;
      const start = new Date(day);
      start.setHours(h, m, 0, 0);
      const svc = services[n % services.length];
      const past = start < now;
      list.push({
        id: uid(),
        clientName: `${pick(FIRST_NAMES, n * 7)} ${pick(LAST_NAMES, n * 3)}`,
        phone: `(11) 9${8000 + n}-${1000 + n * 13}`,
        serviceName: svc.name,
        start: start.toISOString(),
        durationMin: svc.durationMin,
        status: past ? (n % 11 === 0 ? "cancelado" : "confirmado") : n % 4 === 0 ? "pendente" : "confirmado",
        source: n % 5 === 0 ? "manual" : "bot",
        notes: "",
      });
    }
  }
  // Remove duplicidade de horário no mesmo dia.
  const seen = new Set<string>();
  return list
    .filter((a) => (seen.has(a.start) ? false : (seen.add(a.start), true)))
    .sort((a, b) => a.start.localeCompare(b.start));
}
