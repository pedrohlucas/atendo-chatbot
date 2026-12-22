"use client";

// Estado do painel no navegador.
//
// Numa conta de verdade, o servidor é a fonte: ao entrar, o painel recebe
// tudo do banco; cada mudança aparece na tela na hora e é gravada no servidor
// em seguida. Se a gravação falhar, o painel mostra um aviso e recarrega o que
// está no banco. Na clínica de exemplo, tudo fica só neste navegador.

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
import { PERSONA_PADRAO } from "./persona-padrao";
import { uid } from "./utils";
import type { ContaServidor } from "./acoes-conta";
import type { DadosPainel } from "@/db/painel";
import type { Assinatura } from "./assinatura";
import {
  carregarPainel,
  criarExemplos,
  enviarMensagemDaEquipe,
  marcarLida,
  mudarStatusConversa,
  removerAgendamento,
  salvarAgendamento,
  salvarConhecimento,
  salvarPersona,
} from "./acoes-painel";

const EMPTY_PERSONA = PERSONA_PADRAO;

const NO_INTEGRATIONS: Integrations = {
  whatsapp: { connected: false, number: null },
  googleCalendar: { connected: false, email: null },
};

const SEM_ASSINATURA: Assinatura = { situacao: "sem-teste", ate: null };

type Resultado = { ok: true } | { ok: false; erro: string };

interface PanelState {
  /** "conta": dados no servidor. "exemplo": clínica de exemplo, só neste navegador. */
  mode: "conta" | "exemplo" | null;
  session: { email: string } | null;
  account: Account | null;
  knowledge: KnowledgeBase;
  persona: BotPersona;
  conversations: Conversation[];
  appointments: Appointment[];
  integrations: Integrations;
  /** Teste grátis e assinatura (só conta; a clínica de exemplo fica sempre "ativa"). */
  assinatura: Assinatura;
  /** Última falha ao gravar no servidor, para o aviso do painel. */
  syncError: string | null;

  signInAccount: (conta: ContaServidor) => void;
  signInDemo: () => void;
  signOut: () => void;
  updateAccount: (patch: Partial<Account>) => void;
  reload: () => Promise<void>;
  dismissSyncError: () => void;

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

// Converte o que veio do banco para o estado do painel, completando o que a
// conta ainda não preencheu.
function fromServer(p: DadosPainel, businessName: string) {
  return {
    knowledge: p.knowledge
      ? { ...p.knowledge, businessName: p.knowledge.businessName || businessName }
      : { ...emptyKnowledgeBase(), businessName },
    persona: p.persona ?? EMPTY_PERSONA,
    integrations: p.integrations ?? NO_INTEGRATIONS,
    assinatura: p.assinatura ?? SEM_ASSINATURA,
    conversations: p.conversations,
    appointments: p.appointments,
  };
}

export const usePanel = create<PanelState>()(
  persist(
    (set, get) => {
      // Grava no servidor quando é uma conta de verdade. A tela já mudou antes;
      // se o servidor recusar, avisa e volta ao que está no banco.
      function sync(acao: () => Promise<Resultado>) {
        if (get().mode !== "conta") return;
        acao()
          .catch((): Resultado => ({ ok: false, erro: "Sem conexão com o servidor. Confira a internet." }))
          .then((r) => {
            if (r.ok) return;
            set({ syncError: r.erro });
            void get().reload();
          });
      }

      return {
        mode: null,
        session: null,
        account: null,
        knowledge: emptyKnowledgeBase(),
        persona: EMPTY_PERSONA,
        conversations: [],
        appointments: [],
        integrations: NO_INTEGRATIONS,
        assinatura: SEM_ASSINATURA,
        syncError: null,

        // Conta que veio do servidor depois do login: tudo vem do banco.
        signInAccount: (c) =>
          set({
            mode: "conta",
            session: { email: c.email },
            account: { name: c.name, email: c.email },
            syncError: null,
            ...fromServer(c.painel, c.businessName),
          }),

        signInDemo: () =>
          set({
            mode: "exemplo",
            session: { email: "demo@bemviver.com.br" },
            account: { name: "Dra. Paula Mendes", email: "demo@bemviver.com.br" },
            knowledge: { ...DEMO_KNOWLEDGE, updatedAt: now() },
            persona: { ...DEMO_PERSONA, updatedAt: now() },
            conversations: buildDemoConversations(),
            appointments: buildDemoAppointments(),
            integrations: {
              whatsapp: { connected: true, number: "(11) 98765-4321" },
              googleCalendar: { connected: false, email: null },
            },
            assinatura: { situacao: "ativa", ate: null },
            syncError: null,
          }),

        // Ao sair de uma conta, nada dela fica guardado neste navegador.
        signOut: () =>
          set((s) =>
            s.mode === "conta"
              ? {
                  mode: null,
                  session: null,
                  account: null,
                  knowledge: emptyKnowledgeBase(),
                  persona: EMPTY_PERSONA,
                  conversations: [],
                  appointments: [],
                  integrations: NO_INTEGRATIONS,
                  assinatura: SEM_ASSINATURA,
                  syncError: null,
                }
              : { mode: null, session: null },
          ),

        updateAccount: (patch) => set((s) => ({ account: s.account ? { ...s.account, ...patch } : s.account })),

        reload: async () => {
          if (get().mode !== "conta") return;
          // null: o servidor não vê mais ninguém logado (sessão expirou). Sai,
          // e o painel leva ao login. Falha de rede (undefined) mantém a tela.
          const p = await carregarPainel().catch(() => undefined);
          if (p === null) get().signOut();
          else if (p) set(fromServer(p, get().knowledge.businessName));
        },

        dismissSyncError: () => set({ syncError: null }),

        saveKnowledge: (kb) => {
          const knowledge = { ...kb, updatedAt: now() };
          set({ knowledge });
          sync(() => salvarConhecimento(knowledge));
        },
        savePersona: (p) => {
          const persona = { ...p, updatedAt: now() };
          set({ persona });
          sync(() => salvarPersona(persona));
        },

        markRead: (id) => {
          set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? { ...c, unread: 0 } : c)) }));
          sync(() => marcarLida(id));
        },

        setConversationStatus: (id, status) => {
          set((s) => ({ conversations: s.conversations.map((c) => (c.id === id ? { ...c, status } : c)) }));
          sync(() => mudarStatusConversa(id, status));
        },

        sendAgentMessage: (id, text) => {
          const msg = { id: uid(), from: "atendente" as const, text, at: now() };
          set((s) => ({
            conversations: s.conversations.map((c) =>
              c.id === id ? { ...c, status: "humano", messages: [...c.messages, msg] } : c,
            ),
          }));
          sync(() => enviarMensagemDaEquipe(id, msg));
        },

        addAppointment: (a) => {
          const novo = { ...a, id: uid() };
          set((s) => ({ appointments: [...s.appointments, novo].sort((x, y) => x.start.localeCompare(y.start)) }));
          sync(() => salvarAgendamento(novo));
        },
        updateAppointment: (id, patch) => {
          set((s) => ({ appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
          const atualizado = get().appointments.find((a) => a.id === id);
          if (atualizado) sync(() => salvarAgendamento(atualizado));
        },
        removeAppointment: (id) => {
          set((s) => ({ appointments: s.appointments.filter((a) => a.id !== id) }));
          sync(() => removerAgendamento(id));
        },

        setIntegration: (key, value) => {
          // Só na clínica de exemplo. Numa conta, as conexões mudam pelas ações
          // próprias (conectarWhatsapp, Google), conferidas no servidor.
          if (get().mode === "conta") return;
          set((s) => ({ integrations: { ...s.integrations, [key]: value } }));
        },

        // Na clínica de exemplo, troca as conversas e a agenda pelos exemplos.
        // Numa conta, acrescenta conversas e horários de exemplo no servidor.
        resetDemoData: () => {
          if (get().mode !== "conta") {
            set({ conversations: buildDemoConversations(), appointments: buildDemoAppointments() });
            return;
          }
          sync(async () => {
            const r = await criarExemplos();
            if (r.ok) await get().reload();
            return r;
          });
        },
      };
    },
    {
      name: "atendo-painel",
      version: 2,
      skipHydration: true,
      // A versão 1 não sabia o modo: quem estava na clínica de exemplo continua
      // nela; qualquer outra sessão antiga é descartada e a conta volta do servidor.
      migrate: (old) => {
        const s = old as Partial<PanelState>;
        return (s.account?.email === "demo@bemviver.com.br" ? { ...s, mode: "exemplo" } : { mode: null, session: null }) as PanelState;
      },
    },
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
