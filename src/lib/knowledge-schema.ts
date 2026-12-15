// Esquema da base de conhecimento.
// IMPORTANTE: este arquivo será reaproveitado pelo mini-formulário da landing
// page. O que o cliente preencher lá chega aqui pré-preenchido após a compra,
// para que ele nunca precise digitar as mesmas informações duas vezes.

import type { DayHours, Faq, KnowledgeBase, SegmentId, Service } from "./types";
import { uid } from "./utils";

export interface SegmentTemplate {
  id: SegmentId;
  label: string;
  emoji: string;
  services: Omit<Service, "id">[];
  faqs: Omit<Faq, "id">[];
}

export const SEGMENTS: SegmentTemplate[] = [
  {
    id: "clinica",
    label: "Clínica médica",
    emoji: "🩺",
    services: [
      { name: "Consulta clínica geral", price: "R$ 250", durationMin: 30, description: "" },
      { name: "Retorno", price: "Gratuito em até 30 dias", durationMin: 20, description: "" },
    ],
    faqs: [
      { question: "Vocês aceitam convênio?", answer: "" },
      { question: "Preciso levar algum documento?", answer: "Documento com foto e carteirinha do convênio, se houver." },
    ],
  },
  {
    id: "odontologia",
    label: "Consultório odontológico",
    emoji: "🦷",
    services: [
      { name: "Avaliação", price: "R$ 120", durationMin: 30, description: "" },
      { name: "Limpeza", price: "R$ 200", durationMin: 45, description: "" },
      { name: "Clareamento", price: "a partir de R$ 800", durationMin: 60, description: "" },
    ],
    faqs: [{ question: "Atendem emergência?", answer: "" }],
  },
  {
    id: "advocacia",
    label: "Escritório de advocacia",
    emoji: "⚖️",
    services: [
      { name: "Consulta inicial", price: "R$ 300", durationMin: 60, description: "Análise do caso e orientação." },
    ],
    faqs: [
      { question: "Quais áreas vocês atendem?", answer: "" },
      { question: "A consulta pode ser online?", answer: "" },
    ],
  },
  {
    id: "estetica",
    label: "Estética e beleza",
    emoji: "💆",
    services: [
      { name: "Limpeza de pele", price: "R$ 180", durationMin: 60, description: "" },
      { name: "Design de sobrancelha", price: "R$ 60", durationMin: 30, description: "" },
    ],
    faqs: [{ question: "Quais formas de pagamento?", answer: "Pix, cartão de crédito e débito." }],
  },
  {
    id: "contabilidade",
    label: "Contabilidade",
    emoji: "📊",
    services: [{ name: "Reunião de diagnóstico", price: "Gratuita", durationMin: 45, description: "" }],
    faqs: [{ question: "Vocês fazem abertura de empresa?", answer: "" }],
  },
  {
    id: "petshop",
    label: "Pet shop / Veterinária",
    emoji: "🐾",
    services: [
      { name: "Banho", price: "a partir de R$ 50", durationMin: 60, description: "" },
      { name: "Consulta veterinária", price: "R$ 150", durationMin: 30, description: "" },
    ],
    faqs: [{ question: "Vocês buscam o pet em casa?", answer: "" }],
  },
  { id: "outro", label: "Outro", emoji: "🏪", services: [], faqs: [] },
];

export function getSegment(id: SegmentId) {
  return SEGMENTS.find((s) => s.id === id) ?? SEGMENTS[SEGMENTS.length - 1];
}

export const DEFAULT_HOURS: DayHours[] = [
  { open: false, start: "08:00", end: "12:00" },
  { open: true, start: "08:00", end: "18:00" },
  { open: true, start: "08:00", end: "18:00" },
  { open: true, start: "08:00", end: "18:00" },
  { open: true, start: "08:00", end: "18:00" },
  { open: true, start: "08:00", end: "18:00" },
  { open: false, start: "08:00", end: "12:00" },
];

export function emptyKnowledgeBase(): KnowledgeBase {
  return {
    businessName: "",
    segment: "outro",
    description: "",
    address: "",
    phone: "",
    website: "",
    services: [],
    hours: DEFAULT_HOURS.map((d) => ({ ...d })),
    faqs: [],
    policies: "",
    updatedAt: null,
  };
}

/** Aplica os serviços/FAQs sugeridos do segmento, sem apagar o que já existe. */
export function applySegmentTemplate(kb: KnowledgeBase, segment: SegmentId): KnowledgeBase {
  const tpl = getSegment(segment);
  return {
    ...kb,
    segment,
    services: kb.services.length ? kb.services : tpl.services.map((s) => ({ ...s, id: uid() })),
    faqs: kb.faqs.length ? kb.faqs : tpl.faqs.map((f) => ({ ...f, id: uid() })),
  };
}

/** Quanto da base está preenchida (0–100). Usado no checklist de onboarding. */
export function knowledgeCompleteness(kb: KnowledgeBase) {
  const checks = [
    kb.businessName.trim().length > 0,
    kb.segment !== "outro" || kb.description.trim().length > 0,
    kb.description.trim().length > 20,
    kb.phone.trim().length > 0 || kb.address.trim().length > 0,
    kb.services.length > 0 && kb.services.every((s) => s.name && s.price),
    kb.hours.some((h) => h.open),
    kb.faqs.length > 0 && kb.faqs.every((f) => f.question && f.answer),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
