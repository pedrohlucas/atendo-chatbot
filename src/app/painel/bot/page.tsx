"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCcw, Send, X } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, PageHeader, SaveBar, Textarea, Toggle } from "@/components/ui";
import { previewReply } from "@/lib/bot-preview";
import { usePanel } from "@/lib/store";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { BotPersona, Tone } from "@/lib/types";
import { cn, isDirty } from "@/lib/utils";

const AVATARS = ["🤖", "👩‍⚕️", "👨‍⚕️", "🦷", "⚖️", "💆", "🐾", "😊", "🌿", "💬"];
const COLORS = [
  { hex: "#059669", name: "Verde" },
  { hex: "#0284c7", name: "Azul" },
  { hex: "#7c3aed", name: "Roxo" },
  { hex: "#db2777", name: "Rosa" },
  { hex: "#ea580c", name: "Laranja" },
  { hex: "#0f172a", name: "Grafite" },
];
const AVATAR_NAMES: Record<string, string> = {
  "🤖": "Robô", "👩‍⚕️": "Médica", "👨‍⚕️": "Médico", "🦷": "Dente", "⚖️": "Balança",
  "💆": "Massagem", "🐾": "Patinha", "😊": "Sorriso", "🌿": "Folha", "💬": "Balão de conversa",
};
const TONES: { id: Tone; label: string; example: string }[] = [
  { id: "formal", label: "Formal", example: "Olá. Em que posso ajudá-lo?" },
  { id: "amigavel", label: "Amigável", example: "Oi! Como posso te ajudar hoje?" },
  { id: "descontraido", label: "Descontraído", example: "Opa, tudo certo? Bora resolver isso!" },
];

export default function BotPage() {
  const saved = usePanel((s) => s.persona);
  const knowledge = usePanel((s) => s.knowledge);
  const save = usePanel((s) => s.savePersona);
  const [p, setP] = useState<BotPersona>(saved);
  const patch = (x: Partial<BotPersona>) => setP((v) => ({ ...v, ...x }));
  const dirty = isDirty(p, saved);
  useUnsavedChanges(dirty);

  return (
    <>
      <PageHeader title="Jeito de falar" description="Como a sua assistente se apresenta, em que tom conversa e até onde ela pode ir. Teste ao lado antes de salvar." />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Identidade" />
            <div className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome da assistente">
                  <Input name="assistantName" autoComplete="off" value={p.name} onChange={(e) => patch({ name: e.target.value })} />
                </Field>
                <div>
                  <p id="rotulo-cor" className="mb-1.5 text-sm font-bold text-grafite">Cor</p>
                  <div className="flex h-10 items-center gap-2" role="group" aria-labelledby="rotulo-cor">
                    {COLORS.map(({ hex: c, name }) => (
                      <button
                        key={c}
                        aria-label={name}
                        aria-pressed={p.color === c}
                        onClick={() => patch({ color: c })}
                        className={cn("h-7 w-7 rounded-full ring-offset-2 transition", p.color === c && "ring-2 ring-grafite")}
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <p id="rotulo-avatar" className="mb-1.5 text-sm font-bold text-grafite">Avatar</p>
                <div className="flex flex-wrap gap-2" role="group" aria-labelledby="rotulo-avatar">
                  {AVATARS.map((a) => (
                    <button
                      key={a}
                      onClick={() => patch({ avatar: a })}
                      aria-label={AVATAR_NAMES[a] ?? a}
                      aria-pressed={p.avatar === a}
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-full border text-xl transition",
                        p.avatar === a ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:bg-slate-50",
                      )}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Mensagem de boas-vindas" hint="A primeira coisa que o cliente lê.">
                <Textarea rows={2} value={p.greeting} onChange={(e) => patch({ greeting: e.target.value })} />
              </Field>
            </div>
          </Card>

          <Card>
            <CardHeader title="Tom de voz" />
            <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                {TONES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => patch({ tone: t.id })}
                    aria-pressed={p.tone === t.id}
                    className={cn(
                      "rounded-lg border p-3 text-left transition",
                      p.tone === t.id ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <p className="text-sm font-medium text-slate-900">{t.label}</p>
                    <p className="mt-1 text-xs text-slate-500">“{t.example}”</p>
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">Usar emojis</p>
                  <p className="text-xs text-slate-500">Deixa a conversa mais leve. Desative para um tom mais sério.</p>
                </div>
                <Toggle checked={p.useEmojis} onChange={(v) => patch({ useEmojis: v })} label="Usar emojis" />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Limites" description="O que a assistente pode e não pode falar." />
            <div className="grid gap-6 p-5 sm:grid-cols-2">
              <TagList label="Pode falar sobre" color="green" items={p.allowedTopics} onChange={(v) => patch({ allowedTopics: v })} placeholder="Convênios" />
              <TagList label="Nunca deve falar sobre" color="red" items={p.forbiddenTopics} onChange={(v) => patch({ forbiddenTopics: v })} placeholder="Diagnósticos" />
              <Field label="Quando passar para um humano" className="sm:col-span-2" hint="A assistente avisa o cliente e a conversa aparece em “Precisam de atenção”.">
                <Textarea rows={2} value={p.handoffRule} onChange={(e) => patch({ handoffRule: e.target.value })} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <ChatPreview persona={p} />
          {!knowledge.services.length && (
            <p className="mt-3 text-xs text-amber-700">Dica: preencha a base de conhecimento para o teste responder preços e horários.</p>
          )}
        </div>
      </div>

      <SaveBar dirty={dirty} savedAt={saved.updatedAt} onReset={() => setP(saved)} onSave={() => save(p)} />
    </>
  );
}

function TagList({ label, items, onChange, placeholder, color }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder: string; color: "green" | "red" }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !items.includes(v)) onChange([...items, v]);
    setDraft("");
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {items.map((t) => (
          <span
            key={t}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
              color === "green" ? "bg-brand-50 text-brand-700" : "bg-red-50 text-red-700",
            )}
          >
            {t}
            <button aria-label={`Remover ${t}`} onClick={() => onChange(items.filter((x) => x !== t))}>
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input aria-label={`Adicionar em: ${label}`} autoComplete="off" value={draft} placeholder={`${placeholder}, depois Enter…`} onChange={(e) => setDraft(e.target.value)} />
      </form>
    </div>
  );
}

type PreviewMsg = { from: "cliente" | "bot" | "aviso"; text: string };

function ChatPreview({ persona }: { persona: BotPersona }) {
  const knowledge = usePanel((s) => s.knowledge);
  const conta = usePanel((s) => s.mode) === "conta";
  const [msgs, setMsgs] = useState<PreviewMsg[]>([]);
  const [text, setText] = useState("");
  const [answering, setAnswering] = useState(false);
  // Sem IA configurada no servidor (ou na clínica de exemplo), usa a prévia com regras.
  const [rules, setRules] = useState(!conta);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msgs]);

  useEffect(() => () => abortRef.current?.abort(), []);

  function restart() {
    abortRef.current?.abort();
    setAnswering(false);
    setMsgs([]);
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || answering) return;
    const history: PreviewMsg[] = [...msgs, { from: "cliente", text: t }];
    setText("");
    if (rules) {
      setMsgs([...history, { from: "bot", text: previewReply(t, knowledge, persona, msgs.length === 0) }]);
      return;
    }

    setMsgs(history);
    setAnswering(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch("/api/assistente/teste", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ persona, mensagens: history }),
        signal: ctrl.signal,
      });
      if (res.status === 503) {
        setRules(true);
        setMsgs([...history, { from: "bot", text: previewReply(t, knowledge, persona, msgs.length === 0) }]);
        return;
      }
      if (!res.ok || !res.body) {
        setMsgs([...history, { from: "aviso", text: (await res.text()) || "A assistente não respondeu agora. Tente de novo." }]);
        return;
      }
      // A resposta chega aos pedaços: a bolha cresce enquanto a assistente escreve.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += value;
        setMsgs([...history, { from: "bot", text: reply }]);
      }
    } catch {
      if (!ctrl.signal.aborted) setMsgs([...history, { from: "aviso", text: "Sem conexão com o servidor. Confira a internet e tente de novo." }]);
    } finally {
      if (abortRef.current === ctrl) setAnswering(false);
      // A assistente pode ter marcado, remarcado ou cancelado: traz a agenda atualizada.
      void usePanel.getState().reload();
    }
  }

  const waiting = answering && msgs.at(-1)?.from === "cliente";

  const suggestions = ["Oi, quanto custa?", "Qual o horário de vocês?", "Quero agendar", "Quero falar com uma pessoa"];

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: persona.color }}>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-lg">{persona.avatar}</div>
        <div className="flex-1">
          <p className="text-sm font-semibold">{persona.name || "Assistente"}</p>
          <p className="text-xs opacity-80">{answering ? "digitando…" : "Conversa de teste"}</p>
        </div>
        <button onClick={restart} title="Recomeçar" aria-label="Recomeçar teste" className="rounded p-1 hover:bg-white/10">
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <div role="log" aria-live="polite" aria-label="Conversa de teste" className="h-96 space-y-2 overflow-y-auto bg-chat-fundo p-4">
        <Bubble from="bot" text={persona.greeting} />
        {msgs.map((m, i) => (
          <Bubble key={i} {...m} />
        ))}
        {waiting && <Typing />}
        {msgs.length === 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2">
            {suggestions.map((s) => (
              <button key={s} onClick={() => setText(s)} className="rounded-full bg-folha px-3 py-1 text-xs text-slate-600 shadow-sm hover:bg-slate-50">
                {s}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-3">
        <Input aria-label="Mensagem de teste" autoComplete="off" placeholder="Escreva como se fosse um cliente…" value={text} onChange={(e) => setText(e.target.value)} />
        <Button type="submit" aria-label="Enviar" className="px-3" disabled={answering}><Send className="h-4 w-4" /></Button>
      </form>
      <p className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
        {rules
          ? conta
            ? "Prévia com regras simples: a IA ainda não está ligada no servidor."
            : "Prévia com regras simples. Na sua conta, quem responde é a assistente de verdade."
          : "Responde com a IA, usando as informações do negócio que estão salvas e o jeito de falar desta tela."}
      </p>
    </Card>
  );
}

function Typing() {
  return (
    <div className="flex justify-start" aria-label="A assistente está escrevendo">
      <p className="flex gap-1 rounded-lg bg-chat-entrada px-3 py-3 shadow-sm">
        {[0, 150, 300].map((d) => (
          <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />
        ))}
      </p>
    </div>
  );
}

function Bubble({ from, text }: PreviewMsg) {
  if (from === "aviso") {
    return <p role="alert" className="mx-auto max-w-[90%] rounded-md bg-red-50 px-3 py-2 text-center text-xs text-red-800">{text}</p>;
  }
  return (
    <div className={cn("flex", from === "cliente" ? "justify-end" : "justify-start")}>
      <p
        className={cn(
          "max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-sm shadow-sm",
          from === "cliente" ? "bg-chat-saida text-slate-900" : "bg-chat-entrada text-slate-900",
        )}
      >
        {text}
      </p>
    </div>
  );
}
