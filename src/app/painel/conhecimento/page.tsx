"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, PageHeader, SaveBar, Textarea, Toggle } from "@/components/ui";
import { SEGMENTS, applySegmentTemplate, knowledgeCompleteness } from "@/lib/knowledge-schema";
import { usePanel } from "@/lib/store";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { KnowledgeBase, SegmentId } from "@/lib/types";
import { WEEKDAYS, cn, isDirty, uid } from "@/lib/utils";

export default function KnowledgePage() {
  const saved = usePanel((s) => s.knowledge);
  const save = usePanel((s) => s.saveKnowledge);
  const [kb, setKb] = useState<KnowledgeBase>(saved);
  const dirty = isDirty(kb, saved);
  useUnsavedChanges(dirty);
  const pct = knowledgeCompleteness(kb);

  const patch = (p: Partial<KnowledgeBase>) => setKb((k) => ({ ...k, ...p }));

  return (
    <>
      <PageHeader
        title="Sobre o seu negócio"
        description="Tudo o que a assistente sabe para responder os clientes. Quanto mais completo, menos ela precisa chamar você."
        action={
          <div className="w-48">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>Completo</span>
              <span className="font-medium text-slate-700">{pct}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
              <div className={cn("h-full rounded-full transition-all", pct >= 70 ? "bg-brand-600" : "bg-amber-400")} style={{ width: `${pct}%` }} />
            </div>
          </div>
        }
      />

      <div className="space-y-6">
        {/* Negócio */}
        <Card>
          <CardHeader title="Sobre o negócio" description="O básico que todo cliente pergunta." />
          <div className="space-y-5 p-5">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Segmento</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {SEGMENTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setKb((k) => applySegmentTemplate(k, s.id as SegmentId))}
                    aria-pressed={kb.segment === s.id}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-lg border px-2 py-3 text-center text-xs font-medium transition-colors",
                      kb.segment === s.id ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    <span className="text-xl" aria-hidden>{s.emoji}</span>
                    {s.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">Ao escolher, sugerimos serviços e perguntas comuns do segmento (só se a lista estiver vazia).</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome do negócio">
                <Input name="businessName" autoComplete="off" value={kb.businessName} onChange={(e) => patch({ businessName: e.target.value })} />
              </Field>
              <Field label="Telefone / WhatsApp">
                <Input type="tel" name="phone" autoComplete="off" inputMode="tel" value={kb.phone} placeholder="(11) 90000-0000…" onChange={(e) => patch({ phone: e.target.value })} />
              </Field>
              <Field label="Endereço">
                <Input name="address" autoComplete="off" value={kb.address} onChange={(e) => patch({ address: e.target.value })} />
              </Field>
              <Field label="Site ou Instagram (opcional)">
                <Input type="url" name="website" autoComplete="off" inputMode="url" spellCheck={false} value={kb.website} placeholder="instagram.com/suaclinica…" onChange={(e) => patch({ website: e.target.value })} />
              </Field>
            </div>
            <Field label="Descrição" hint="Explique como se estivesse contando para um novo funcionário: o que vocês fazem, para quem, diferenciais.">
              <Textarea rows={3} value={kb.description} onChange={(e) => patch({ description: e.target.value })} />
            </Field>
          </div>
        </Card>

        {/* Serviços e preços */}
        <Card>
          <CardHeader
            title="Serviços e preços"
            description="A assistente usa esta lista para responder preços e para saber quanto tempo reservar na agenda."
            action={
              <Button variant="secondary" size="sm" onClick={() => patch({ services: [...kb.services, { id: uid(), name: "", price: "", durationMin: 30, description: "" }] })}>
                <Plus className="h-4 w-4" /> Adicionar
              </Button>
            }
          />
          <div className="divide-y divide-slate-100">
            {kb.services.length === 0 && <p className="px-5 py-6 text-sm text-slate-500">Nenhum serviço cadastrado.</p>}
            {kb.services.map((s, i) => {
              const upd = (p: Partial<typeof s>) => patch({ services: kb.services.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={s.id} className="grid items-end gap-3 px-5 py-4 sm:grid-cols-[2fr_1.3fr_0.8fr_auto]">
                  <Field label="Serviço"><Input name={`service-${i}-name`} autoComplete="off" value={s.name} onChange={(e) => upd({ name: e.target.value })} /></Field>
                  <Field label="Preço"><Input name={`service-${i}-price`} autoComplete="off" value={s.price} placeholder="R$ 150 ou sob consulta…" onChange={(e) => upd({ price: e.target.value })} /></Field>
                  <Field label="Duração (min)">
                    <Input type="number" min={5} step={5} value={s.durationMin} onChange={(e) => upd({ durationMin: Number(e.target.value) })} />
                  </Field>
                  <Button variant="ghost" aria-label="Remover serviço" onClick={() => patch({ services: kb.services.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Horários */}
        <Card>
          <CardHeader title="Horário de funcionamento" description="Fora destes horários a assistente avisa que a equipe responde no próximo expediente — e continua agendando." />
          <div className="divide-y divide-slate-100">
            {kb.hours.map((h, i) => {
              const upd = (p: Partial<typeof h>) => patch({ hours: kb.hours.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={i} className="flex flex-wrap items-center gap-4 px-5 py-3">
                  <span className="w-24 text-sm font-medium text-slate-700">{WEEKDAYS[i]}</span>
                  <Toggle checked={h.open} onChange={(v) => upd({ open: v })} label={`Aberto ${WEEKDAYS[i]}`} />
                  {h.open ? (
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <Input type="time" aria-label={`${WEEKDAYS[i]}: abre às`} className="w-32" value={h.start} onChange={(e) => upd({ start: e.target.value })} />
                      até
                      <Input type="time" aria-label={`${WEEKDAYS[i]}: fecha às`} className="w-32" value={h.end} onChange={(e) => upd({ end: e.target.value })} />
                    </div>
                  ) : (
                    <span className="text-sm text-slate-400">Fechado</span>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* FAQ */}
        <Card>
          <CardHeader
            title="Perguntas frequentes"
            description="As dúvidas que mais chegam no seu WhatsApp, com a resposta que você daria."
            action={
              <Button variant="secondary" size="sm" onClick={() => patch({ faqs: [...kb.faqs, { id: uid(), question: "", answer: "" }] })}>
                <Plus className="h-4 w-4" /> Adicionar
              </Button>
            }
          />
          <div className="divide-y divide-slate-100">
            {kb.faqs.length === 0 && <p className="px-5 py-6 text-sm text-slate-500">Nenhuma pergunta cadastrada.</p>}
            {kb.faqs.map((f, i) => {
              const upd = (p: Partial<typeof f>) => patch({ faqs: kb.faqs.map((x, j) => (j === i ? { ...x, ...p } : x)) });
              return (
                <div key={f.id} className="flex gap-3 px-5 py-4">
                  <div className="flex-1 space-y-2">
                    <Input aria-label={`Pergunta ${i + 1}`} name={`faq-${i}-question`} autoComplete="off" placeholder="Vocês aceitam convênio?…" value={f.question} onChange={(e) => upd({ question: e.target.value })} />
                    <Textarea aria-label={`Resposta da pergunta ${i + 1}`} name={`faq-${i}-answer`} rows={2} placeholder="Sim, aceitamos Unimed e Bradesco Saúde…" value={f.answer} onChange={(e) => upd({ answer: e.target.value })} className={cn(!f.answer && "border-amber-300")} />
                  </div>
                  <Button variant="ghost" aria-label="Remover pergunta" onClick={() => patch({ faqs: kb.faqs.filter((_, j) => j !== i) })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Políticas */}
        <Card>
          <CardHeader title="Regras e políticas" description="Formas de pagamento, convênios, cancelamento, atrasos, documentos necessários..." />
          <div className="p-5">
            <Textarea rows={4} aria-label="Regras e políticas" name="policies" value={kb.policies} onChange={(e) => patch({ policies: e.target.value })} />
          </div>
        </Card>
      </div>

      <SaveBar dirty={dirty} savedAt={saved.updatedAt} onReset={() => setKb(saved)} onSave={() => save(kb)} />
    </>
  );
}
