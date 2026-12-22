"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { clearDraft, draftToKnowledge, useDraft } from "@/lib/onboarding-draft";
import { BotaoGoogle } from "@/components/auth/botao-google";
import { Button, Field, Input } from "@/components/ui";
import { criarConta } from "@/lib/acoes-conta";
import { usePanel } from "@/lib/store";

export function CadastroForm({ google }: { google: boolean }) {
  const router = useRouter();
  const signInAccount = usePanel((s) => s.signInAccount);
  // Se a pessoa veio do mini-formulário da landing, aproveita o que ela já preencheu.
  const draft = useDraft();
  const [form, setForm] = useState({ name: "", email: "", businessName: "", password: "" });
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const businessName = form.businessName || draft?.businessName || "";
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const r = await criarConta({
      name: form.name,
      email: form.email,
      password: form.password,
      businessName,
      knowledge: draft ? draftToKnowledge(draft) : undefined,
    }).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));

    if (!r.ok) {
      setEnviando(false);
      setError(r.erro);
      errorRef.current?.focus();
      return;
    }
    // O que veio da landing já está salvo no servidor junto com a conta.
    clearDraft();
    if ("confirmar" in r) {
      setConfirmar(true);
      return;
    }
    signInAccount(r.conta);
    router.push("/painel");
  }

  if (confirmar) {
    return (
      <>
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Confirme o seu e-mail</h1>
        <p className="mt-3 text-pretty text-grafite-2">
          Enviamos um link para <strong className="text-grafite">{form.email}</strong>. Abra o link para ativar a conta e
          entrar no painel. Se não aparecer em alguns minutos, olhe a caixa de spam.
        </p>
        <p className="mt-6 text-sm text-slate-500">
          Já confirmou? <Link href="/login" className="font-medium text-brand-700 hover:underline">Entrar</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Criar sua conta</h1>
      <p className="mt-1.5 text-grafite-2">
        {draft
          ? "As informações do seu negócio já estão guardadas. Falta só criar o acesso ao painel."
          : "Em poucos minutos sua assistente está pronta para atender."}
      </p>

      {google && (
        <div className="mt-8">
          <BotaoGoogle />
          <div className="mt-6 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> ou com e-mail <span className="h-px flex-1 bg-slate-200" />
          </div>
        </div>
      )}

      <form onSubmit={submit} className={google ? "mt-6 space-y-4" : "mt-8 space-y-4"}>
        <Field label="Seu nome">
          <Input name="name" required autoComplete="name" value={form.name} onChange={set("name")} />
        </Field>
        <Field label="Nome do negócio">
          <Input name="organization" required autoComplete="organization" placeholder="Clínica Sorriso…" value={businessName} onChange={set("businessName")} />
        </Field>
        <Field label="E-mail">
          <Input type="email" name="email" required autoComplete="email" spellCheck={false} value={form.email} onChange={set("email")} />
        </Field>
        <Field label="Senha" hint="Mínimo de 8 caracteres.">
          <Input type="password" name="password" required minLength={8} autoComplete="new-password" value={form.password} onChange={set("password")} />
        </Field>
        <p ref={errorRef} tabIndex={-1} aria-live="polite" className="text-sm text-red-600 outline-none">{error}</p>
        <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Criando conta…" : "Criar conta"}</Button>
        <p className="text-xs text-grafite-2">
          Ao criar a conta, você concorda com os <Link href="/termos" className="underline hover:text-brand-700">Termos de Uso</Link> e a{" "}
          <Link href="/privacidade" className="underline hover:text-brand-700">Política de Privacidade</Link>.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Já tem conta? <Link href="/login" className="font-medium text-brand-700 hover:underline">Entrar</Link>
      </p>
    </>
  );
}
