"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearDraft, draftToKnowledge, useDraft } from "@/lib/onboarding-draft";
import { Button, Field, Input } from "@/components/ui";
import { usePanel } from "@/lib/store";

export default function SignUpPage() {
  const router = useRouter();
  const signUp = usePanel((s) => s.signUp);
  // Se a pessoa veio do mini-formulário da landing, aproveita o que ela já preencheu.
  const draft = useDraft();
  const [form, setForm] = useState({ name: "", email: "", businessName: "", password: "" });
  const businessName = form.businessName || draft?.businessName || "";
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    signUp({
      name: form.name,
      email: form.email,
      businessName,
      knowledge: draft ? draftToKnowledge(draft) : undefined,
    });
    clearDraft();
    router.push("/painel");
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Criar sua conta</h1>
      <p className="mt-1.5 text-grafite-2">
        {draft
          ? "As informações do seu negócio já estão guardadas. Falta só criar o acesso ao painel."
          : "Em poucos minutos sua assistente está pronta para atender."}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-4">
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
        <Button type="submit" className="w-full">Criar conta</Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Já tem conta? <Link href="/login" className="font-medium text-brand-700 hover:underline">Entrar</Link>
      </p>
    </>
  );
}
