"use client";

// Pré-cadastro feito no mini-formulário da landing page.
// Fica guardado no navegador até a pessoa criar a conta; no cadastro, vira a
// base de conhecimento inicial do painel. Assim ninguém digita duas vezes.
// Na fase do motor, isto passa a ser salvo no servidor junto com o pagamento.

import { useMemo, useSyncExternalStore } from "react";
import { applySegmentTemplate, emptyKnowledgeBase } from "./knowledge-schema";
import type { KnowledgeBase, SegmentId } from "./types";
import { uid } from "./utils";

export const DRAFT_KEY = "atendo-pre-cadastro";

export interface OnboardingDraft {
  segment: SegmentId;
  businessName: string;
  phone: string;
  services: { name: string; price: string }[];
  weekdaysOpen: boolean[]; // índice 0 = domingo
  opensAt: string;
  closesAt: string;
  faq: { question: string; answer: string };
}

export function emptyDraft(): OnboardingDraft {
  return {
    segment: "clinica",
    businessName: "",
    phone: "",
    services: [{ name: "", price: "" }],
    weekdaysOpen: [false, true, true, true, true, true, false],
    opensAt: "08:00",
    closesAt: "18:00",
    faq: { question: "", answer: "" },
  };
}

export function saveDraft(d: OnboardingDraft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch {}
}

export function loadDraft(): OnboardingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? { ...emptyDraft(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {}
}

/** Converte o pré-cadastro na base de conhecimento do painel. */
export function draftToKnowledge(d: OnboardingDraft): KnowledgeBase {
  const kb: KnowledgeBase = {
    ...emptyKnowledgeBase(),
    businessName: d.businessName.trim(),
    phone: d.phone.trim(),
    segment: d.segment,
    services: d.services
      .filter((s) => s.name.trim())
      .map((s) => ({ id: uid(), name: s.name.trim(), price: s.price.trim() || "sob consulta", durationMin: 30, description: "" })),
    hours: d.weekdaysOpen.map((open) => ({ open, start: d.opensAt, end: d.closesAt })),
    faqs: d.faq.question.trim() ? [{ id: uid(), question: d.faq.question.trim(), answer: d.faq.answer.trim() }] : [],
  };
  // Completa com as sugestões do segmento o que a pessoa deixou em branco.
  return applySegmentTemplate(kb, d.segment);
}

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

/** Lê o pré-cadastro sem divergência entre servidor (null) e navegador. */
export function useDraft(): OnboardingDraft | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(DRAFT_KEY);
      } catch {
        return null;
      }
    },
    () => null,
  );
  return useMemo(() => {
    if (!raw) return null;
    try {
      return { ...emptyDraft(), ...JSON.parse(raw) } as OnboardingDraft;
    } catch {
      return null;
    }
  }, [raw]);
}
