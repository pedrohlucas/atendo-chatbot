import type { BotPersona } from "./types";

// Jeito de falar de quem ainda não configurou a assistente. Usado pelo painel
// e pelo servidor (WhatsApp), para os dois falarem igual.
export const PERSONA_PADRAO: BotPersona = {
  name: "Assistente",
  avatar: "🤖",
  color: "#047857",
  tone: "amigavel",
  greeting: "Olá! Como posso ajudar?",
  useEmojis: true,
  allowedTopics: ["Preços e serviços", "Horários de funcionamento", "Agendamentos"],
  forbiddenTopics: [],
  handoffRule: "Quando o cliente pedir para falar com uma pessoa.",
  updatedAt: null,
};
