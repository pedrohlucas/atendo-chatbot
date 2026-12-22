"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Button, Card, CardHeader, Dialog, Field, Input } from "@/components/ui";
import { excluirConta } from "@/lib/acoes-painel";

// Cartão "Excluir conta" da página Conta (direito previsto na LGPD).
export function CartaoExcluirConta() {
  const [aberto, setAberto] = useState(false);
  return (
    <Card>
      <CardHeader title="Excluir conta" />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="min-w-0 flex-1 text-sm text-grafite-2">
          Apaga o seu acesso, as conversas, a agenda e as informações do negócio. A assinatura é cancelada na hora. Veja os detalhes na{" "}
          <Link href="/privacidade#excluir" className="font-medium text-brand-700 underline">Política de Privacidade</Link>.
        </p>
        <Button variant="danger" onClick={() => setAberto(true)}>Excluir conta</Button>
      </div>
      {aberto && <DialogoExcluir onClose={() => setAberto(false)} />}
    </Card>
  );
}

function DialogoExcluir({ onClose }: { onClose: () => void }) {
  const id = useId();
  const [palavra, setPalavra] = useState("");
  const [erro, setErro] = useState("");
  const [excluindo, setExcluindo] = useState(false);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    setExcluindo(true);
    setErro("");
    const r = await excluirConta(palavra).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (!r.ok) {
      setErro(r.erro);
      setExcluindo(false);
      return;
    }
    // Apaga a cópia do painel deste navegador e sai direto para o início
    // (sem passar pelo estado do painel, que mandaria para o login).
    localStorage.removeItem("atendo-painel");
    location.replace("/");
  }

  return (
    <Dialog onClose={excluindo ? () => {} : onClose} labelledBy={id} className="w-full max-w-md">
      <Card className="p-5">
        <form onSubmit={confirmar}>
          <h2 id={id} className="text-balance text-lg font-extrabold">Excluir a conta de vez?</h2>
          <div className="mt-2 space-y-2 text-[0.9375rem] text-grafite-2">
            <p>A assistente para de atender no WhatsApp, a assinatura é cancelada e tudo do negócio é apagado: conversas, agenda, informações e jeito de falar.</p>
            <p>Não dá para desfazer. Pagamentos já feitos não são devolvidos automaticamente.</p>
          </div>
          <Field label="Para confirmar, digite excluir" className="mt-4">
            <Input name="confirmacao" autoComplete="off" spellCheck={false} value={palavra} onChange={(e) => setPalavra(e.target.value)} data-autofocus />
          </Field>
          <p aria-live="polite" className="mt-2 min-h-5 text-sm text-red-600">{erro}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={excluindo}>Cancelar</Button>
            <Button type="submit" variant="danger" disabled={excluindo || palavra.trim().toLowerCase() !== "excluir"}>
              {excluindo ? "Excluindo…" : "Excluir conta"}
            </Button>
          </div>
        </form>
      </Card>
    </Dialog>
  );
}
