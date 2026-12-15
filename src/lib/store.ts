"use client";

// Estado do painel, persistido no navegador (localStorage).
// A conta e o login já vêm do servidor (Supabase); a base de conhecimento, a
// personalidade, as conversas e a agenda ainda ficam aqui e vão para o banco
// nas próximas etapas, sem o restante do painel mudar.

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Account,
  Appointment,
  BotPersona,
  Conversation,
  ConversationStatus,
  Integrations,
  KnowledgeBase,
} from "./types";
import { emptyKnowledgeBase } from "./knowledge-schema";
import {
  DEMO_KNOWLEDGE,
  DEMO_PERSONA,
  buildDemoAppointments,
  buildDemoConversations,
} from "./mock-data";
import { uid } from "./utils";
import type { ContaServidor } from "./acoes-conta";

const EMPTY_PERSONA: BotPersona = {
  name: "Assistente",
  avatar: "🤖",
  color: "#059669",
  tone: "amigavel",
  greeting: "Olá! Como posso ajudar?",
  useEmojis: true,
  allowedTopics: ["Preços e serviços", "Horários de funcionamento", "Agendamentos"],
  forbiddenTopics: [],
  handoffRule: "Quando o cliente pedir para falar com uma pessoa.",
  updatedAt: null,
};

const NO_INTEGRATIONS: Integrations = {
  whatsapp: { connected: false, number: null },
  googleCalendar: { connected: false, email: null },
};

interface PanelState {
  session: { email: string } | null;
  account: Account | null;
  knowledge: KnowledgeBase;
  persona: BotPersona;
  conversations: Conversation[];
  appointments: Appointment[];
  integrations: Integrations;

  signInAccount: (conta: ContaServidor) => void;
  signInDemo: () => void;
  signOut: () => void;
  updateAccount: (patch: Partial<Account>) => void;

  saveKnowledge: (kb: KnowledgeBase) => void;
  savePersona: (p: BotPersona) => void;

  markRead: (id: string) => void;
  setConversationStatus: (id: string, status: ConversationStatus) => void;
  sendAgentMessage: (id: string, text: string) => void;

  addAppointment: (a: Omit<Appointment, "id">) => void;
  updateAppointment: (id: string, patch: Partial<Appointment>) => void;
  removeAppointment: (id: string) => void;

  setIntegration: <K extends keyof Integrations>(key: K, value: Integrations[K]) => void;
  resetDemoData: () => void;
}

const now = () => new Date().toISOString();

export const usePanel = create<PanelState>()(
  persist(
    (set) => ({
      session: null,
      account: null,
      knowledge: emptyKnowledgeBase(),
      persona: EMPTY_PERSONA,
      conversations: [],
      appointments: [],
      integrations: NO_INTEGRATIONS,

      // Conta que veio do servidor depois do login. Se é a mesma pessoa que já
      // usava este navegador, mantém o que está salvo aqui; se é outra (ou era a
      // clínica de exemplo), começa do zero com o que o servidor tem.
      signInAccount: (c) =>
        set((s) => {
          const account = { name: c.name, email: c.email, plan: c.plan };
          if (s.account?.email.toLowerCase() === c.email.toLowerCase()) return { session: { email: c.email }, account };
          return {
            session: { email: c.email },
            account,
            // Quem veio do mini-formulário da landing já chega com a base preenchida.
            knowledge: c.knowledge
              ? { ...c.knowledge, businessName: c.businessName, updatedAt: now() }
              : { ...emptyKnowledgeBase(), businessName: c.businessName },
            persona: EMPTY_PERSONA,
            conversations: [],
            appointments: [],
            integrations: NO_INTEGRATIONS,
          };
        }),

      signInDemo: () =>
        set({
          session: { email: "demo@bemviver.com.br" },
          account: { name: "Dra. Paula Mendes", email: "demo@bemviver.com.br", plan: "profissional" },
          knowledge: { ...DEMO_KNOWLEDGE, updatedAt: now() },
          persona: { ...DEMO_PERSONA, updatedAt: now() },
          conversations: buildDemoConversations(),
          appointments: buildDemoAppointments(),
          integrations: {
            whatsapp: { connected: true, number: "(11) 98765-4321" },
            googleCalendar: { connected: false, email: null },
          },
        }),

      signOut: () => set({ session: null }),

      updateAccount: (patch) => set((s) => ({ account: s.account ? { ...s.account, ...patch } : s.account })),

      saveKnowledge: (kb) => set({ knowledge: { ...kb, updatedAt: now() } }),
      savePersona: (p) => set({ persona: { ...p, updatedAt: now() } }),

      markRead: (id) =>
        set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? { ...c, unread: 0 } : c)) })),

      setConversationStatus: (id, status) =>
        set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? { ...c, status } : c)) })),

      sendAgentMessage: (id, text) =>
        set((s) => ({
          conversations: s.conversations.map((c) =>
            c.id === id
              ? {
                  ...c,
                  status: "humano",
                  messages: [...c.messages, { id: uid(), from: "atendente", text, at: now() }],
                }
              : c,
          ),
        })),

      addAppointment: (a) =>
        set((s) => ({
          appointments: [...s.appointments, { ...a, id: uid() }].sort((x, y) => x.start.localeCompare(y.start)),
        })),
      updateAppointment: (id, patch) =>
        set((s) => ({ appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      removeAppointment: (id) => set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) })),

      setIntegration: (key, value) => set((s) => ({ integrations: { ...s.integrations, [key]: value } })),

      resetDemoData: () =>
        set({ conversations: buildDemoConversations(), appointments: buildDemoAppointments() }),
    }),
    { name: "atendo-painel", version: 1, skipHydration: true },
  ),
);

// Hidrata o estado do localStorage só no cliente (evita divergência com o SSR).
if (typeof window !== "undefined") void usePanel.persist.rehydrate();

export function useHydrated() {
  return useSyncExternalStore(
    (cb) => usePanel.persist.onFinishHydration(cb),
    () => usePanel.persist.hasHydrated(),
    () => false,
  );
}
