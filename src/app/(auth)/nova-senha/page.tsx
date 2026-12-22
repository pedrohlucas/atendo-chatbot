"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { definirNovaSenha } from "@/lib/acoes-conta";
import { usePanel } from "@/lib/store";

// Destino do link de "Esqueci minha senha": o link já abriu a sessão, falta só
// escolher a senha nova.
export default function NovaSenhaPage() {
  const router = useRouter();
  const signInAccount = usePanel((s) => s.signInAccount);
  const [senha, setSenha] = useState("");
  const [repetida, setRepetida] = useState("");
  const [erro, setErro] = useState("");
  const [expirou, setExpirou] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const erroRef = useRef<HTMLParagraphElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (senha !== repetida) {
      setErro("As duas senhas não são iguais. Digite a mesma senha nos dois campos.");
      erroRef.current?.focus();
      return;
    }
    setEnviando(true);
    const r = await definirNovaSenha(senha).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (r.ok) {
      signInAccount(r.conta);
      router.push("/painel");
      return;
    }
    setEnviando(false);
    setErro(r.erro);
    setExpirou(r.erro.includes("link"));
    erroRef.current?.focus();
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">Criar uma senha nova</h1>
      <p className="mt-1.5 text-grafite-2">Depois de salvar, você já entra no painel com ela.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label="Senha nova" hint="Mínimo de 8 caracteres.">
          <Input type="password" name="password" required minLength={8} autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
        </Field>
        <Field label="Repita a senha nova">
          <Input type="password" name="password-confirm" required minLength={8} autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
        </Field>
        <p ref={erroRef} tabIndex={-1} aria-live="polite" className="text-sm text-red-600 outline-none">
          {erro}
          {expirou && (
            <>
              {" "}
              <Link href="/esqueci" className="font-medium text-brand-700 hover:underline">Pedir outro link</Link>
            </>
          )}
        </p>
        <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Salvando…" : "Salvar senha e entrar"}</Button>
      </form>
    </>
  );
}
