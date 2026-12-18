// Simulador de respostas para a pré-visualização do bot no painel.
// NÃO é o motor de verdade: é só um conjunto de regras simples para o dono do
// negócio sentir como a persona e a base de conhecimento se comportam.
// Na fase do motor, isto será trocado por uma chamada ao modelo de IA,
// usando os mesmos dados (persona + base de conhecimento) como contexto.

import type { BotPersona, KnowledgeBase } from "./types";
import { WEEKDAYS } from "./utils";

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9\s]/g, " ");

const words = (s: string) => norm(s).split(/\s+/).filter((w) => w.length > 3);

const has = (text: string, ...keys: string[]) => keys.some((k) => norm(text).includes(k));

function style(p: BotPersona, text: string, emoji = "") {
  return p.useEmojis && emoji ? `${text} ${emoji}` : text;
}

export function summarizeHours(kb: KnowledgeBase) {
  const parts: string[] = [];
  kb.hours.forEach((h, i) => {
    if (h.open) parts.push(`${WEEKDAYS[i]}: ${h.start.replace(":00", "h")} às ${h.end.replace(":00", "h")}`);
  });
  return parts.length ? parts.join("\n") : "Ainda não tenho os horários cadastrados.";
}

export function previewReply(input: string, kb: KnowledgeBase, p: BotPersona, isFirst: boolean): string {
  const hello = { formal: "Olá.", amigavel: "Oi!", descontraido: "Opa, tudo certo?" }[p.tone];

  if (has(input, "humano", "atendente", "pessoa", "falar com alguem", "reclama", "urgente", "urgencia")) {
    return style(p, "Entendi. Vou chamar alguém da equipe para continuar com você — em instantes alguém responde por aqui.", "🙏");
  }

  // Perguntas frequentes: maior sobreposição de palavras.
  const inWords = new Set(words(input));
  let best: { score: number; answer: string } | null = null;
  for (const f of kb.faqs) {
    if (!f.answer) continue;
    const score = words(f.question).filter((w) => inWords.has(w)).length;
    if (score >= 1 && (!best || score > best.score)) best = { score, answer: f.answer };
  }
  if (best && best.score >= 2) return style(p, best.answer);

  if (has(input, "preco", "valor", "quanto custa", "quanto e", "custa")) {
    const specific = kb.services.find((s) => words(s.name).some((w) => inWords.has(w)));
    if (specific) return style(p, `${specific.name}: ${specific.price}. Quer que eu veja um horário para você?`, "😊");
    if (!kb.services.length) return style(p, "Ainda não tenho os valores aqui. Vou pedir para a equipe te responder.");
    return style(p, `Nossos valores:\n${kb.services.map((s) => `• ${s.name}: ${s.price}`).join("\n")}\n\nQuer agendar algum?`, "😊");
  }

  if (has(input, "agendar", "marcar", "agenda", "disponivel", "vaga", "consulta")) {
    return style(p, "Claro! Tenho horários amanhã às 9h, 10h30 e 15h. Qual fica melhor para você?", "📅");
  }

  if (has(input, "horario", "abre", "fecha", "funciona", "aberto", "sabado", "domingo")) {
    return style(p, `Nosso horário de atendimento:\n${summarizeHours(kb)}`, "🕐");
  }

  if (has(input, "endereco", "onde fica", "localiza", "chegar", "estaciona")) {
    return kb.address ? style(p, `Ficamos em ${kb.address}.`, "📍") : style(p, "Ainda não tenho o endereço cadastrado.");
  }

  if (best) return style(p, best.answer);

  if (isFirst || has(input, "oi", "ola", "bom dia", "boa tarde", "boa noite")) return p.greeting || hello;

  return style(p, "Hmm, essa eu não sei responder com certeza. Vou passar para a equipe e alguém te retorna em breve.", "🙂");
}
