"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Badge, Button, Card, CardHeader, Dialog, Field, Input } from "@/components/ui";
import { comecarTeste } from "@/lib/acoes-painel";
import { DIAS_DE_TESTE, TESTES_POR_DIA } from "@/lib/assinatura";
import { BRAND, PLANO } from "@/lib/brand";
import { usePanel } from "@/lib/store";

// Teste grátis e assinatura no painel: o aviso do topo, a janela para começar
// o teste e o cartão da página Conta.

const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

export function TesteGratisDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  const account = usePanel((s) => s.account);
  const reload = usePanel((s) => s.reload);
  const [email, setEmail] = useState(account?.email ?? "");
  const [whatsapp, setWhatsapp] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const r = await comecarTeste(email, whatsapp).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (!r.ok) {
      setEnviando(false);
      return setErro(r.erro);
    }
    await reload();
    onClose();
  }

  return (
    <Dialog onClose={onClose} labelledBy={id} className="w-full max-w-md">
      <Card className="p-5">
        <h2 id={id} className="text-balance text-lg font-extrabold">Começar {DIAS_DE_TESTE} dias de teste grátis</h2>
        <p className="mt-2 text-[0.9375rem] text-grafite-2">
          Durante o teste, a assistente responde seus clientes no WhatsApp de verdade. Deixe um contato para a gente
          acompanhar o seu teste. Nada é cobrado.
        </p>
        <form className="mt-5 space-y-4" onSubmit={enviar}>
          <Field label="E-mail">
            <Input type="email" name="email" autoComplete="email" required spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} data-autofocus />
          </Field>
          <Field label="Seu WhatsApp" hint="O seu número pessoal, para falarmos com você.">
            <Input type="tel" name="whatsapp" autoComplete="tel" inputMode="tel" required placeholder="(11) 91234-5678…" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
          </Field>
          <p aria-live="polite" className="text-sm text-red-600">{erro}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={enviando}>{enviando ? "Começando…" : "Começar teste grátis"}</Button>
          </div>
        </form>
      </Card>
    </Dialog>
  );
}

// Faixa no topo do painel enquanto a assistente não atende ou o teste corre.
export function AvisoAssinatura() {
  const mode = usePanel((s) => s.mode);
  const { situacao, ate } = usePanel((s) => s.assinatura);
  const [abrir, setAbrir] = useState(false);
  if (mode !== "conta" || situacao === "ativa") return null;

  const estilo =
    situacao === "vencida"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : "border-brand-100 bg-brand-50 text-brand-900";
  return (
    <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-8">
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border px-4 py-3 text-sm ${estilo}`}>
        <p className="min-w-0 flex-1">
          {situacao === "sem-teste" && <>A assistente ainda não responde seus clientes no WhatsApp. Configure tudo e, quando quiser, comece {DIAS_DE_TESTE} dias de teste grátis.</>}
          {situacao === "teste" && ate && <>Teste grátis até {dia(ate)}.</>}
          {situacao === "vencida" && <>O período acabou e a assistente parou de responder no WhatsApp. As mensagens continuam chegando nas Conversas.</>}
        </p>
        {situacao === "sem-teste" ? (
          <Button size="sm" onClick={() => setAbrir(true)}>Começar teste grátis</Button>
        ) : (
          <Link href="/painel/conta#assinatura" className="font-bold underline">{situacao === "vencida" ? "Assinar" : "Ver assinatura"}</Link>
        )}
      </div>
      {abrir && <TesteGratisDialog onClose={() => setAbrir(false)} />}
    </div>
  );
}

export function CartaoAssinatura() {
  const mode = usePanel((s) => s.mode);
  const { situacao, ate } = usePanel((s) => s.assinatura);
  const [abrir, setAbrir] = useState(false);
  const itens = PLANO.itens.map((i) => i.charAt(0).toLowerCase() + i.slice(1)).join(", ");

  const estado = {
    "sem-teste": { badge: <Badge>sem teste</Badge>, texto: `A assistente ainda não atende no WhatsApp. O chat de teste do painel tem ${TESTES_POR_DIA} mensagens por dia.` },
    teste: { badge: <Badge color="green">teste grátis</Badge>, texto: ate ? `A assistente atende no WhatsApp até ${dia(ate)}.` : "" },
    ativa: { badge: <Badge color="green">ativo</Badge>, texto: ate && mode === "conta" ? `Pago até ${dia(ate)}.` : "" },
    vencida: { badge: <Badge color="amber">vencido</Badge>, texto: "A assistente parou de responder no WhatsApp até a assinatura ser paga." },
  }[situacao];

  return (
    <Card id="assinatura" className="scroll-mt-20">
      <CardHeader title="Assinatura" />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-medium text-slate-900">Plano {BRAND.name} {estado.badge}</p>
          {estado.texto && <p className="mt-1 text-sm text-grafite-2">{estado.texto}</p>}
          <p className="mt-1 text-sm text-slate-500">Tudo incluído: {itens}.</p>
        </div>
        {mode === "conta" && situacao === "sem-teste" ? (
          <Button onClick={() => setAbrir(true)}>Começar teste grátis</Button>
        ) : mode === "conta" && situacao !== "ativa" ? (
          <div className="text-right">
            <Button variant="secondary" disabled>Assinar</Button>
            <p className="mt-1 text-xs text-slate-500">O pagamento pelo site chega em breve.</p>
          </div>
        ) : null}
      </div>
      {abrir && <TesteGratisDialog onClose={() => setAbrir(false)} />}
    </Card>
  );
}
