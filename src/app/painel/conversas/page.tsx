"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Bot, CheckCheck, Hand, MessagesSquare, Search, Send, UserRound } from "lucide-react";
import { Avatar, Badge, Button, Card, EmptyState, Input } from "@/components/ui";
import { lastAt } from "@/lib/mock-data";
import { usePanel } from "@/lib/store";
import type { Conversation, ConversationStatus } from "@/lib/types";
import { cn, formatRelative, formatTime } from "@/lib/utils";

const FILTERS: { id: "todas" | ConversationStatus; label: string }[] = [
  { id: "todas", label: "Todas" },
  { id: "humano", label: "Esperam você" },
  { id: "bot", label: "Com a assistente" },
  { id: "encerrada", label: "Encerradas" },
];

const STATUS_BADGE: Record<ConversationStatus, { color: "ink" | "amber" | "slate"; label: string }> = {
  bot: { color: "ink", label: "Assistente atendendo" },
  humano: { color: "amber", label: "Espera você" },
  encerrada: { color: "slate", label: "Encerrada" },
};

export default function ConversationsPage() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const router = useRouter();
  const params = useSearchParams();
  const selectedId = params.get("c");
  const conversations = usePanel((s) => s.conversations);
  // Filtro, busca e conversa aberta ficam na URL: dá para compartilhar o
  // link, usar voltar/avançar e abrir uma conversa em outra aba.
  const filter = FILTERS.find((f) => f.id === params.get("f"))?.id ?? "todas";
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const hrefWith = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const qs = next.toString();
    return qs ? `/painel/conversas?${qs}` : "/painel/conversas";
  };
  const go = (patch: Record<string, string | null>) => router.replace(hrefWith(patch), { scroll: false });

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return conversations
      .filter((c) => filter === "todas" || c.status === filter)
      .filter(
        (c) =>
          !query ||
          c.contactName.toLowerCase().includes(query) ||
          c.phone.includes(query) ||
          c.messages.some((m) => m.text.toLowerCase().includes(query)),
      )
      .sort((a, b) => lastAt(b).localeCompare(lastAt(a)));
  }, [conversations, filter, q]);

  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Conversas</h1>
        <p className="mt-1.5 text-[0.9375rem] text-grafite-2">Tudo o que a assistente respondeu, e para quem. Assuma uma conversa quando quiser.</p>
      </div>

      <Card className="grid h-[calc(100vh-11rem)] min-h-[520px] overflow-hidden md:grid-cols-[340px_1fr]">
        {/* Lista */}
        <div className={cn("flex min-h-0 flex-col border-r border-slate-200", selected && "hidden md:flex")}>
          <div className="space-y-3 border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input type="search" aria-label="Buscar conversas" autoComplete="off" className="pl-9" placeholder="Buscar nome, telefone ou mensagem…" value={q} onChange={(e) => {
                  setQ(e.target.value);
                  go({ q: e.target.value.trim() || null });
                }} />
            </div>
            <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Filtrar conversas">
              {FILTERS.map((f) => {
                const count = f.id === "todas" ? null : conversations.filter((c) => c.status === f.id).length;
                return (
                  <button
                    key={f.id}
                    onClick={() => go({ f: f.id === "todas" ? null : f.id })}
                    aria-pressed={filter === f.id}
                    className={cn(
                      "whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      filter === f.id ? "bg-brand-600 text-sobre-tinta" : "bg-papel text-grafite hover:bg-brand-50",
                    )}
                  >
                    {f.label}
                    {f.id === "humano" && count ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>
          </div>
          <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto" aria-label={`${list.length} conversas`}>
            {list.length === 0 && <li className="p-6 text-center text-sm text-slate-500">Nenhuma conversa encontrada.</li>}
            {list.map((c) => (
              <li key={c.id} className="[contain-intrinsic-size:auto_76px] [content-visibility:auto]">
                <Link
                  href={hrefWith({ c: c.id })}
                  replace
                  scroll={false}
                  aria-current={c.id === selectedId ? "true" : undefined}
                  className={cn("flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50", c.id === selectedId && "bg-brand-50")}
                >
                  <Avatar name={c.contactName} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className={cn("truncate text-sm", c.unread ? "font-semibold text-slate-900" : "font-medium text-slate-700")}>{c.contactName}</p>
                      <span className="shrink-0 text-xs text-slate-400">{formatRelative(lastAt(c))}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p className="flex-1 truncate text-sm text-slate-500">{c.messages[c.messages.length - 1]?.text}</p>
                      {c.unread > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-sobre-tinta">{c.unread}</span>}
                    </div>
                    {c.status === "humano" && <p className="mt-1 text-xs font-bold"><span className="marca-texto">Espera você</span></p>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Detalhe */}
        <div className={cn("min-h-0", !selected && "hidden md:block")}>
          {selected ? (
            <Thread key={selected.id} conversation={selected} onBack={() => go({ c: null })} />
          ) : (
            <EmptyState icon={<MessagesSquare className="h-5 w-5" />} title="Selecione uma conversa" description="Escolha um contato à esquerda para ver o histórico completo." />
          )}
        </div>
      </Card>
    </>
  );
}

function Thread({ conversation: c, onBack }: { conversation: Conversation; onBack: () => void }) {
  const persona = usePanel((s) => s.persona);
  const markRead = usePanel((s) => s.markRead);
  const setStatus = usePanel((s) => s.setConversationStatus);
  const sendAgentMessage = usePanel((s) => s.sendAgentMessage);
  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (c.unread) markRead(c.id);
  }, [c.id, c.unread, markRead]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [c.messages.length]);

  const badge = STATUS_BADGE[c.status];
  const dayOf = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <button onClick={onBack} className="rounded p-1 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Voltar">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar name={c.contactName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{c.contactName}</p>
          <p className="text-xs text-grafite-2">WhatsApp {c.phone}</p>
        </div>
        <Badge color={badge.color} className="hidden sm:inline-flex">{badge.label}</Badge>
        {c.status === "bot" && (
          <Button size="sm" variant="secondary" onClick={() => setStatus(c.id, "humano")}>
            <Hand className="h-4 w-4" /> Assumir
          </Button>
        )}
        {c.status === "humano" && (
          <Button size="sm" variant="secondary" onClick={() => setStatus(c.id, "bot")}>
            <Bot className="h-4 w-4" /> Devolver à assistente
          </Button>
        )}
        {c.status !== "encerrada" && (
          <Button size="sm" variant="ghost" onClick={() => setStatus(c.id, "encerrada")} title="Encerrar conversa" aria-label="Encerrar conversa">
            <CheckCheck className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div role="log" aria-live="polite" aria-label={`Mensagens com ${c.contactName}`} className="flex-1 space-y-2 overflow-y-auto bg-chat-fundo px-4 py-4">
        {c.messages.map((m, i) => {
          const day = dayOf(m.at);
          const showDay = i === 0 || day !== dayOf(c.messages[i - 1].at);
          const mine = m.from !== "cliente";
          return (
            <div key={m.id}>
              {showDay && (
                <p className="my-3 text-center">
                  <span className="rounded-md bg-folha/80 px-2 py-1 text-xs text-slate-500 shadow-sm">{day}</span>
                </p>
              )}
              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[75%] rounded-lg px-3 py-2 text-sm shadow-sm", mine ? "bg-chat-saida" : "bg-chat-entrada")}>
                  {mine && (
                    <p className="mb-0.5 flex items-center gap-1 text-[11px] font-medium" style={{ color: m.from === "bot" ? persona.color : "#b45309" }}>
                      {m.from === "bot" ? <><Bot className="h-3 w-3" /> {persona.name}</> : <><UserRound className="h-3 w-3" /> Equipe</>}
                    </p>
                  )}
                  <p className="whitespace-pre-line text-slate-900">{m.text}</p>
                  <p className="mt-0.5 text-right text-[10px] text-chat-hora">{formatTime(m.at)}</p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {c.status === "encerrada" ? (
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-slate-500">
          Conversa encerrada.
          <Button size="sm" variant="secondary" onClick={() => setStatus(c.id, "humano")}>Reabrir</Button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            sendAgentMessage(c.id, text.trim());
            setText("");
          }}
          className="border-t border-slate-200 p-3"
        >
          {c.status === "bot" && <p className="mb-2 text-xs text-slate-500">Ao enviar uma mensagem, você assume a conversa e a assistente para de responder este contato.</p>}
          <div className="flex gap-2">
            <Input aria-label={`Responder a ${c.contactName}`} autoComplete="off" placeholder="Responder como equipe…" value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" aria-label="Enviar" className="px-3"><Send className="h-4 w-4" /></Button>
          </div>
        </form>
      )}
    </div>
  );
}
