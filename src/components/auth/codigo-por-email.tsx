"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Input } from "@/components/ui";
import { confirmarCodigo, reenviarCodigo } from "@/lib/acoes-conta";
import { usePanel } from "@/lib/store";

const ESPERA = 60; // segundos até poder pedir outro código

// Tela do código de 6 dígitos: depois do cadastro e quando alguém entra com
// senha num navegador novo.
export function CodigoPorEmail({ email, titulo, motivo, aoVoltar }: { email: string; titulo: string; motivo: string; aoVoltar: () => void }) {
  const router = useRouter();
  const signInAccount = usePanel((s) => s.signInAccount);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(ESPERA);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera(espera - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  async function confirmar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    setAviso("");
    const r = await confirmarCodigo(email, codigo).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (r.ok) {
      signInAccount(r.conta);
      router.push("/painel");
      return;
    }
    setEnviando(false);
    setErro(r.erro);
    campo.current?.focus();
  }

  async function reenviar() {
    setErro("");
    setAviso("");
    setEspera(ESPERA);
    const r = await reenviarCodigo(email).catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    if (r.ok) setAviso("Mandamos um código novo. Use o mais recente.");
    else setErro(r.erro);
    campo.current?.focus();
  }

  return (
    <>
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">{titulo}</h1>
      <p className="mt-3 text-pretty text-grafite-2">
        {motivo} Enviamos um código para <strong className="text-grafite">{email}</strong>. Se não aparecer em alguns
        minutos, olhe a caixa de spam.
      </p>

      <form onSubmit={confirmar} className="mt-8 space-y-4">
        <Field label="Código">
          <Input
            ref={campo}
            name="codigo"
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,12}"
            maxLength={12}
            spellCheck={false}
            className="text-center font-mono text-2xl tracking-[0.4em]"
            aria-invalid={!!erro}
            aria-describedby="erro-codigo"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.replace(/[^\d ]/g, ""))}
          />
        </Field>
        <p id="erro-codigo" aria-live="polite" className={erro ? "text-sm text-red-600" : "text-sm text-grafite-2"}>{erro || aviso}</p>
        <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Conferindo…" : "Confirmar"}</Button>
      </form>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <button type="button" onClick={aoVoltar} className="font-medium text-brand-700 hover:underline">
          Usar outro e-mail
        </button>
        <button type="button" onClick={reenviar} disabled={espera > 0} className="font-medium text-brand-700 hover:underline disabled:text-grafite-2 disabled:no-underline">
          {espera > 0 ? `Mandar outro código em ${espera}s` : "Mandar outro código"}
        </button>
      </div>
    </>
  );
}
