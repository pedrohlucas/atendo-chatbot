"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Badge, Button, Card, CardHeader, ConfirmDialog, Dialog, Field, Input } from "@/components/ui";
import { abrirFatura, assinar, cancelarAssinaturaAtual, comecarTeste } from "@/lib/acoes-painel";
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
  const { situacao, ate, cobranca } = usePanel((s) => s.assinatura);
  const [abrir, setAbrir] = useState(false);
  if (mode !== "conta" || situacao === "ativa") return null;
  if (cobranca && situacao !== "teste") {
    return (
      <div className="mx-auto mt-4 max-w-6xl px-4 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="min-w-0 flex-1">Fatura em aberto. A assistente começa a atender no WhatsApp assim que o pagamento for confirmado.</p>
          <Link href="/painel/conta#assinatura" className="font-bold underline">Pagar a fatura</Link>
        </div>
      </div>
    );
  }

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

// Pede o CPF ou CNPJ (o Asaas exige para emitir a fatura) e abre o pagamento.
function AssinarDialog({ onClose }: { onClose: () => void }) {
  const id = useId();
  const [doc, setDoc] = useState("");
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setIndo(true);
    setErro("");
    const r = await assinar(doc).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (!r.ok) {
      setIndo(false);
      return setErro(r.erro);
    }
    if (r.url) return location.assign(r.url);
    setIndo(false);
    setErro("A assinatura foi criada, mas a fatura ainda está sendo gerada. Em instantes, use o botão Pagar a fatura.");
  }

  return (
    <Dialog onClose={onClose} labelledBy={id} className="w-full max-w-md">
      <Card className="p-5">
        <h2 id={id} className="text-balance text-lg font-extrabold">Assinar por R$ {PLANO.preco} por mês</h2>
        <p className="mt-2 text-[0.9375rem] text-grafite-2">
          Você paga por Pix, boleto ou cartão na página de pagamento do Asaas. A assistente passa a atender assim que o
          pagamento for confirmado. Sem fidelidade: dá para cancelar quando quiser.
        </p>
        <form className="mt-5 space-y-4" onSubmit={enviar}>
          <Field label="CPF ou CNPJ" hint="Vai na fatura. Use o CNPJ se quiser a cobrança no nome da empresa.">
            <Input name="cpf-cnpj" inputMode="numeric" autoComplete="off" spellCheck={false} required placeholder="000.000.000-00…" value={doc} onChange={(e) => setDoc(e.target.value)} data-autofocus />
          </Field>
          <p aria-live="polite" className="text-sm text-red-600">{erro}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={indo}>{indo ? "Abrindo o pagamento…" : "Ir para o pagamento"}</Button>
          </div>
        </form>
      </Card>
    </Dialog>
  );
}

export function CartaoAssinatura() {
  const mode = usePanel((s) => s.mode);
  const reload = usePanel((s) => s.reload);
  const { situacao, ate, cobranca } = usePanel((s) => s.assinatura);
  const [aberto, setAberto] = useState<"teste" | "assinar" | "cancelar" | null>(null);
  const [aviso, setAviso] = useState("");
  const [abrindo, setAbrindo] = useState(false);
  const conta = mode === "conta";
  const itens = PLANO.itens.map((i) => i.charAt(0).toLowerCase() + i.slice(1)).join(", ");

  async function pagarFatura() {
    setAbrindo(true);
    setAviso("");
    const r = await abrirFatura().catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    setAbrindo(false);
    if (!r.ok) return setAviso(r.erro);
    if (r.url) return location.assign(r.url);
    setAviso("Nenhuma fatura em aberto agora. Se você acabou de pagar, a confirmação pode levar alguns minutos.");
  }

  const ativa = situacao === "ativa";
  const texto = !conta
    ? ""
    : ativa && cobranca
      ? `Em dia. Próxima cobrança perto de ${dia(ate!)}.`
      : ativa
        ? `Assinatura cancelada. A assistente atende até ${dia(ate!)}.`
        : cobranca
          ? "Fatura em aberto. A assistente começa a atender assim que o pagamento for confirmado."
          : {
              "sem-teste": `A assistente ainda não atende no WhatsApp. O chat de teste do painel tem ${TESTES_POR_DIA} mensagens por dia.`,
              teste: ate ? `Teste grátis: a assistente atende no WhatsApp até ${dia(ate)}.` : "",
              vencida: "A assistente parou de responder no WhatsApp até a assinatura ser paga.",
              ativa: "",
            }[situacao];
  const badge = ativa ? <Badge color="green">ativo</Badge> : cobranca ? <Badge color="amber">aguardando pagamento</Badge> : situacao === "teste" ? <Badge color="green">teste grátis</Badge> : situacao === "vencida" ? <Badge color="amber">vencido</Badge> : <Badge>sem teste</Badge>;

  return (
    <Card id="assinatura" className="scroll-mt-20">
      <CardHeader title="Assinatura" />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 font-medium text-slate-900">Plano {BRAND.name}, R$ {PLANO.preco} por mês {conta && badge}</p>
          {texto && <p className="mt-1 text-sm text-grafite-2">{texto}</p>}
          <p className="mt-1 text-sm text-slate-500">Tudo incluído: {itens}.</p>
        </div>
        {conta && (
          <div className="flex flex-wrap gap-2">
            {situacao === "sem-teste" && !cobranca && <Button variant="secondary" onClick={() => setAberto("teste")}>Começar teste grátis</Button>}
            {cobranca && !ativa && <Button onClick={pagarFatura} disabled={abrindo}>{abrindo ? "Abrindo…" : "Pagar a fatura"}</Button>}
            {!cobranca && <Button onClick={() => setAberto("assinar")}>{ativa ? "Assinar de novo" : "Assinar"}</Button>}
            {cobranca && <Button variant="ghost" onClick={() => setAberto("cancelar")}>Cancelar assinatura</Button>}
          </div>
        )}
      </div>
      {aviso && <p aria-live="polite" className="px-5 pb-5 text-sm text-grafite-2">{aviso}</p>}
      {aberto === "teste" && <TesteGratisDialog onClose={() => setAberto(null)} />}
      {aberto === "assinar" && <AssinarDialog onClose={() => setAberto(null)} />}
      {aberto === "cancelar" && (
        <ConfirmDialog
          title="Cancelar a assinatura?"
          description={ativa ? `A cobrança para. A assistente continua atendendo até ${dia(ate!)}, o fim do período já pago.` : "A fatura em aberto é cancelada e nada é cobrado."}
          confirmLabel="Cancelar assinatura"
          onCancel={() => setAberto(null)}
          onConfirm={async () => {
            setAberto(null);
            const r = await cancelarAssinaturaAtual().catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
            if (!r.ok) setAviso(r.erro);
            await reload();
          }}
        />
      )}
    </Card>
  );
}
