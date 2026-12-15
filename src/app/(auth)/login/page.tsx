"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { usePanel } from "@/lib/store";

export default function LoginPage() {
  const router = useRouter();
  const signIn = usePanel((s) => s.signIn);
  const signInDemo = usePanel((s) => s.signInDemo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (signIn(email)) router.push("/painel");
    else {
      setError("Nenhuma conta com esse e-mail neste navegador. Confira o e-mail, crie uma conta ou explore a clínica de exemplo.");
      emailRef.current?.focus();
    }
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Entrar no painel</h1>
      <p className="mt-1.5 text-grafite-2">Gerencie o atendimento automático do seu negócio.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="E-mail">
          <Input
            ref={emailRef}
            type="email"
            name="email"
            required
            autoComplete="email"
            spellCheck={false}
            aria-invalid={!!error}
            aria-describedby={error ? "erro-login" : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Senha">
          <Input type="password" name="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <p id="erro-login" aria-live="polite" className="text-sm text-red-600">{error}</p>
        <Button type="submit" className="w-full">Entrar</Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> ou <span className="h-px flex-1 bg-slate-200" />
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          signInDemo();
          router.push("/painel");
        }}
      >
        Explorar com uma clínica de exemplo
      </Button>

      <p className="mt-6 text-center text-sm text-slate-500">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-brand-700 hover:underline">Criar conta</Link>
      </p>
      <p className="mt-4 text-center text-xs text-slate-400">
        Versão de desenvolvimento: os dados ficam salvos só neste navegador.
      </p>
    </>
  );
}
