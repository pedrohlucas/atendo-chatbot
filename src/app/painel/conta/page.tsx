"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, CardHeader, ConfirmDialog, Field, Input, PageHeader } from "@/components/ui";
import { atualizarNome } from "@/lib/acoes-conta";
import { usePanel } from "@/lib/store";
import type { Account } from "@/lib/types";

const EMPTY_ACCOUNT: Account = { name: "", email: "", plan: "essencial" };

const PLANS = {
  essencial: { label: "Essencial", desc: "1 número de WhatsApp, até 500 conversas por mês" },
  profissional: { label: "Profissional", desc: "1 número de WhatsApp, conversas ilimitadas e Google Agenda" },
};

export default function AccountPage() {
  const router = useRouter();
  const account = usePanel((s) => s.account) ?? EMPTY_ACCOUNT;
  const updateAccount = usePanel((s) => s.updateAccount);
  const resetDemoData = usePanel((s) => s.resetDemoData);
  const conta = usePanel((s) => s.mode) === "conta";
  const [name, setName] = useState(account.name);
  const [nameError, setNameError] = useState("");
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState<"reset" | "wipe" | null>(null);

  return (
    <>
      <PageHeader title="Conta" description="Seus dados de acesso e plano." />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Dados pessoais" />
          <form
            className="grid gap-4 p-5 sm:grid-cols-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const r = await atualizarNome(name).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
              if (!r.ok) {
                setNameError(r.erro);
                return;
              }
              updateAccount({ name });
              setNameError("");
              setSaved(true);
            }}
          >
            <Field label="Nome"><Input name="name" autoComplete="name" value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} /></Field>
            <Field label="E-mail" hint="Para trocar o e-mail, fale com o suporte."><Input value={account.email} disabled /></Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <Button type="submit">Salvar nome</Button>
              <span className={nameError ? "text-sm text-red-600" : "text-sm text-brand-700"} aria-live="polite">{nameError || (saved ? "Nome salvo." : "")}</span>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader title="Plano" />
          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="flex items-center gap-2 font-medium text-slate-900">{PLANS[account.plan].label} <Badge color="green">ativo</Badge></p>
              <p className="mt-1 text-sm text-slate-500">{PLANS[account.plan].desc}</p>
            </div>
            <Button variant="secondary" disabled title="Em breve">Gerenciar plano</Button>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Dados de exemplo"
            description={conta ? "Para ver o painel funcionando antes de conectar o WhatsApp." : "A clínica de exemplo fica salva só neste navegador."}
          />
          <div className="flex flex-wrap gap-3 p-5">
            <Button variant="secondary" onClick={() => setConfirm("reset")}>
              {conta ? "Adicionar conversas e agenda de exemplo" : "Gerar conversas e agenda de exemplo"}
            </Button>
            {!conta && (
              <Button variant="danger" onClick={() => setConfirm("wipe")}>
                Apagar dados locais
              </Button>
            )}
          </div>
        </Card>
      </div>

      {confirm === "reset" && (
        <ConfirmDialog
          title={conta ? "Adicionar conversas e agenda de exemplo?" : "Trocar conversas e agenda pelos exemplos?"}
          description={
            conta
              ? "Entram conversas dos últimos 30 dias e horários na agenda, ao lado do que você já tem. Dá para apagar os horários de exemplo na agenda."
              : "As conversas e os horários atuais deste navegador serão substituídos por dados de exemplo."
          }
          confirmLabel={conta ? "Adicionar exemplos" : "Trocar pelos exemplos"}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            resetDemoData();
            setConfirm(null);
          }}
        />
      )}
      {confirm === "wipe" && (
        <ConfirmDialog
          title="Apagar todos os dados deste navegador?"
          description="Conta, informações do negócio, jeito de falar, conversas e agenda serão apagados. Não dá para desfazer."
          confirmLabel="Apagar tudo"
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            localStorage.removeItem("atendo-painel");
            router.push("/login");
            location.reload();
          }}
        />
      )}
    </>
  );
}
