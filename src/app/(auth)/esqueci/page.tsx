"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { pedirNovaSenha } from "@/lib/acoes-conta";

export default function EsqueciPage() {
  return (
    <Suspense fallback={<Esqueci emailInicial="" />}>
      <ComEmailDoLogin />
    </Suspense>
  );
}

// Quem veio do login com o e-mail digitado não precisa digitar de novo.
function ComEmailDoLogin() {
  const email = useSearchParams().get("email") ?? "";
  return <Esqueci key={email} emailInicial={email} />;
}

function Esqueci({ emailInicial }: { emailInicial: string }) {
  const [email, setEmail] = useState(emailInicial);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    const r = await pedirNovaSenha(email).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    setEnviando(false);
    if (r.ok) setEnviado(true);
    else {
      setErro(r.erro);
      emailRef.current?.focus();
    }
  }

  if (enviado) {
    return (
      <>
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Confira o seu e-mail</h1>
        <p className="mt-3 text-pretty text-grafite-2">
          Se existir uma conta com <strong className="text-grafite">{email}</strong>, chega em instantes um link para criar
          uma senha nova. Se não aparecer em alguns minutos, olhe a caixa de spam.
        </p>
        <p className="mt-6 text-sm text-slate-500">
          <button type="button" onClick={() => setEnviado(false)} className="font-medium text-brand-700 hover:underline">
            Usar outro e-mail
          </button>
          {"  "}ou <Link href="/login" className="font-medium text-brand-700 hover:underline">voltar para o login</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Esqueceu a senha?</h1>
      <p className="mt-1.5 text-grafite-2">Digite o e-mail da sua conta e enviamos um link para criar uma senha nova.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="E-mail">
          <Input
            ref={emailRef}
            type="email"
            name="email"
            required
            autoComplete="email"
            spellCheck={false}
            aria-invalid={!!erro}
            aria-describedby={erro ? "erro-esqueci" : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <p id="erro-esqueci" aria-live="polite" className="text-sm text-red-600">{erro}</p>
        <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Enviando…" : "Enviar link"}</Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Lembrou a senha? <Link href="/login" className="font-medium text-brand-700 hover:underline">Entrar</Link>
      </p>
    </>
  );
}
