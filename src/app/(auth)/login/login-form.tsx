"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { BotaoGoogle } from "@/components/auth/botao-google";
import { CodigoPorEmail } from "@/components/auth/codigo-por-email";
import { Button, Field, Input } from "@/components/ui";
import { entrar, entrarNoExemplo } from "@/lib/acoes-conta";
import { usePanel } from "@/lib/store";

export function LoginForm({ google }: { google: boolean }) {
  const router = useRouter();
  const signInAccount = usePanel((s) => s.signInAccount);
  const signInDemo = usePanel((s) => s.signInDemo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [codigo, setCodigo] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError("");
    const r = await entrar(email, password).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (r.ok && "codigo" in r) {
      setEnviando(false);
      setCodigo(true);
      return;
    }
    if (r.ok) {
      signInAccount(r.conta);
      router.push("/painel");
      return;
    }
    setEnviando(false);
    setError(r.erro);
    emailRef.current?.focus();
  }

  if (codigo) {
    return (
      <CodigoPorEmail
        email={email.trim().toLowerCase()}
        titulo="Confirme que é você"
        motivo="É a primeira vez que você entra por este navegador."
        aoVoltar={() => { setCodigo(false); setPassword(""); }}
      />
    );
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Entrar no painel</h1>
      <p className="mt-1.5 text-grafite-2">Gerencie o atendimento automático do seu negócio.</p>

      <Suspense>
        <AvisoDoLink />
      </Suspense>

      {google && (
        <div className="mt-8">
          <BotaoGoogle />
          <div className="mt-6 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> ou com e-mail <span className="h-px flex-1 bg-slate-200" />
          </div>
        </div>
      )}

      <form onSubmit={submit} className={google ? "mt-6 space-y-4" : "mt-8 space-y-4"}>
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
        <div>
          <Field label="Senha">
            <Input type="password" name="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Link href={email ? `/esqueci?email=${encodeURIComponent(email)}` : "/esqueci"} className="mt-1.5 inline-block text-sm font-medium text-brand-700 hover:underline">
            Esqueci minha senha
          </Link>
        </div>
        <p id="erro-login" aria-live="polite" className="text-sm text-red-600">{error}</p>
        <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> ou <span className="h-px flex-1 bg-slate-200" />
      </div>

      <Button
        variant="secondary"
        className="w-full"
        onClick={async () => {
          await entrarNoExemplo();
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
    </>
  );
}

// Quando o link do e-mail expirou ou já foi usado, o servidor volta com ?erro=link.
function AvisoDoLink() {
  const params = useSearchParams();
  if (params.get("erro") !== "link") return null;
  return (
    <p role="alert" className="mt-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Esse link expirou ou já foi usado. Entre com o seu e-mail e senha, ou peça um link novo em &quot;Esqueci minha senha&quot;.
    </p>
  );
}
