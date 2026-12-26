"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { SEGMENTS } from "@/lib/knowledge-schema";
import { emptyDraft, saveDraft, useDraft, type OnboardingDraft } from "@/lib/onboarding-draft";
import { WEEKDAYS, WEEKDAYS_SHORT, cn } from "@/lib/utils";

// O mini-formulário da landing. Usa o mesmo esquema da base de conhecimento
// do painel: o que for preenchido aqui chega pronto depois do cadastro.

export function QuickSetupForm() {
  const stored = useDraft();
  const [edits, setEdits] = useState<OnboardingDraft | null>(null);
  const d = edits ?? stored ?? emptyDraft();
  const [saved, setSaved] = useState(false);
  const patch = (p: Partial<OnboardingDraft>) => {
    setSaved(false);
    setEdits({ ...d, ...p });
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    saveDraft(d);
    setSaved(true);
    document.getElementById("preco")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset>
        <legend className="text-[0.9375rem] font-bold">Tipo de negócio</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {SEGMENTS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={d.segment === s.id}
              onClick={() => patch({ segment: s.id })}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                d.segment === s.id ? "border-brand-600 bg-brand-50 font-bold text-brand-700" : "border-pauta bg-folha hover:border-brand-200",
              )}
            >
              <span aria-hidden>{s.emoji}</span>
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome do negócio">
          <Input name="organization" autoComplete="organization" required placeholder="Odonto Sorriso…" value={d.businessName} onChange={(e) => patch({ businessName: e.target.value })} />
        </Field>
        <Field label="WhatsApp do negócio">
          <Input type="tel" name="tel" autoComplete="tel" inputMode="tel" placeholder="(11) 90000-0000…" value={d.phone} onChange={(e) => patch({ phone: e.target.value })} />
        </Field>
      </div>

      <fieldset>
        <legend className="text-[0.9375rem] font-bold">Serviços e preços</legend>
        <p className="text-sm text-grafite-2">Os principais bastam. Dá para completar depois no painel.</p>
        <div className="mt-3 space-y-2">
          {d.services.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_9rem_auto] gap-2">
              <Input
                aria-label={`Serviço ${i + 1}`}
                autoComplete="off"
                placeholder={i === 0 ? "Limpeza…" : "Outro serviço…"}
                value={s.name}
                onChange={(e) => patch({ services: d.services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
              />
              <Input
                aria-label={`Preço do serviço ${i + 1}`}
                autoComplete="off"
                placeholder="R$ 200…"
                value={s.price}
                onChange={(e) => patch({ services: d.services.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)) })}
              />
              <Button
                type="button"
                variant="ghost"
                aria-label={`Remover serviço ${i + 1}`}
                disabled={d.services.length === 1}
                onClick={() => patch({ services: d.services.filter((_, j) => j !== i) })}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </Button>
            </div>
          ))}
        </div>
        {d.services.length < 5 && (
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => patch({ services: [...d.services, { name: "", price: "" }] })}>
            <Plus className="h-4 w-4" aria-hidden /> Adicionar serviço
          </Button>
        )}
      </fieldset>

      <fieldset>
        <legend className="text-[0.9375rem] font-bold">Horário de atendimento</legend>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <div role="group" aria-label="Dias abertos" className="flex gap-1">
            {WEEKDAYS_SHORT.map((w, i) => (
              <button
                key={w}
                type="button"
                aria-pressed={d.weekdaysOpen[i]}
                aria-label={WEEKDAYS[i]}
                onClick={() => patch({ weekdaysOpen: d.weekdaysOpen.map((v, j) => (j === i ? !v : v)) })}
                className={cn(
                  "h-10 w-11 rounded-md border text-sm transition-colors",
                  d.weekdaysOpen[i] ? "border-brand-600 bg-brand-600 font-bold text-sobre-tinta" : "border-pauta bg-folha text-grafite-2 hover:border-brand-200",
                )}
              >
                {w}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 text-sm text-grafite-2">
            <Input type="time" aria-label="Abre às" className="w-32" value={d.opensAt} onChange={(e) => patch({ opensAt: e.target.value })} />
            até
            <Input type="time" aria-label="Fecha às" className="w-32" value={d.closesAt} onChange={(e) => patch({ closesAt: e.target.value })} />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-[0.9375rem] font-bold">A pergunta que mais chega no seu WhatsApp</legend>
        <div className="mt-2 grid gap-2">
          <Input aria-label="Pergunta" autoComplete="off" placeholder="Vocês aceitam convênio?…" value={d.faq.question} onChange={(e) => patch({ faq: { ...d.faq, question: e.target.value } })} />
          <Textarea aria-label="Sua resposta" rows={2} placeholder="Sim: Unimed, Bradesco Saúde e SulAmérica…" value={d.faq.answer} onChange={(e) => patch({ faq: { ...d.faq, answer: e.target.value } })} />
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4 border-t border-pauta pt-6">
        <Button type="submit">Guardar e continuar</Button>
        <p className="text-sm text-grafite-2" aria-live="polite">
          {saved ? (
            <>Guardado neste navegador. Consulte o valor abaixo ou <Link href="/cadastro" className="font-bold text-brand-700 hover:underline">crie a conta agora</Link>.</>
          ) : (
            "Nada é cobrado nesta etapa."
          )}
        </p>
      </div>
    </form>
  );
}
