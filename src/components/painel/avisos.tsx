"use client";

import { useEffect, useState } from "react";
import { Button, Card, CardHeader } from "@/components/ui";
import { desligarAvisos, ligarAvisos, testarAviso } from "@/lib/acoes-painel";

// Cartão "Avisos neste aparelho" da página Conta. Cada navegador (computador,
// celular) liga os avisos separadamente.

type Estado = "carregando" | "sem-suporte" | "iphone-sem-app" | "negado" | "desligado" | "ligado";

const CHAVE = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

function chaveEmBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export const suporta = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const iphoneForaDoApp = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) && !(window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone);

export async function inscricaoAtual() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

// Este aparelho já recebe avisos? null enquanto confere; "sem-suporte" quando o
// navegador não tem como receber.
export function useAvisosNoAparelho() {
  const [estado, setEstado] = useState<"ligado" | "desligado" | "sem-suporte" | null>(null);
  useEffect(() => {
    let vivo = true;
    (async () => {
      const e = !CHAVE || (!suporta() && !iphoneForaDoApp()) ? "sem-suporte" : suporta() && (await inscricaoAtual().catch(() => null)) ? "ligado" : "desligado";
      if (vivo) setEstado(e);
    })();
    return () => {
      vivo = false;
    };
  }, []);
  return estado;
}

export function CartaoAvisos() {
  const [estado, setEstado] = useState<Estado>("carregando");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let vivo = true;
    (async () => {
      let e: Estado;
      if (!CHAVE) e = "sem-suporte";
      else if (!suporta()) e = iphoneForaDoApp() ? "iphone-sem-app" : "sem-suporte";
      else if (Notification.permission === "denied") e = "negado";
      else e = (await inscricaoAtual().catch(() => null)) ? "ligado" : "desligado";
      if (vivo) setEstado(e);
    })();
    return () => {
      vivo = false;
    };
  }, []);

  async function ligar() {
    setOcupado(true);
    setMsg("");
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setEstado(permissao === "denied" ? "negado" : "desligado");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const insc = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(CHAVE) }));
      const r = await ligarAvisos(insc.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } });
      if (!r.ok) {
        await insc.unsubscribe().catch(() => {});
        return setMsg(r.erro);
      }
      setEstado("ligado");
      await testarAviso().catch(() => null);
      setMsg("Pronto. Mandamos um aviso de teste para este aparelho.");
    } catch {
      setMsg("Não foi possível ligar os avisos neste navegador. Tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  async function desligar() {
    setOcupado(true);
    setMsg("");
    const insc = await inscricaoAtual().catch(() => null);
    if (insc) {
      await desligarAvisos(insc.endpoint).catch(() => null);
      await insc.unsubscribe().catch(() => {});
    }
    setEstado("desligado");
    setOcupado(false);
  }

  async function testar() {
    setOcupado(true);
    const r = await testarAviso().catch(() => ({ ok: false as const, erro: "Sem conexão com o servidor. Tente de novo." }));
    setMsg(r.ok ? "Aviso de teste enviado. Ele chega em alguns segundos." : r.erro);
    setOcupado(false);
  }

  const texto: Record<Estado, string> = {
    carregando: "Conferindo este aparelho…",
    "sem-suporte": "Este navegador não recebe avisos. No computador, use Chrome, Edge ou Firefox; no Android, o Chrome.",
    "iphone-sem-app": "No iPhone, primeiro adicione o painel à Tela de Início: toque em Compartilhar e em Adicionar à Tela de Início. Depois abra o Atenddo por lá e ligue os avisos.",
    negado: "Os avisos foram bloqueados neste navegador. Libere nas configurações do site (o cadeado ao lado do endereço) e volte aqui.",
    desligado: "Receba um aviso no celular ou no computador quando a assistente chamar a equipe ou quando um cliente estiver esperando uma pessoa.",
    ligado: "Este aparelho recebe avisos quando a assistente chamar a equipe ou quando um cliente estiver esperando uma pessoa.",
  };

  return (
    <Card>
      <CardHeader title="Avisos neste aparelho" />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <p className="min-w-0 flex-1 text-sm text-grafite-2">{texto[estado]}</p>
        <div className="flex gap-2">
          {estado === "desligado" && <Button onClick={ligar} disabled={ocupado}>{ocupado ? "Ligando…" : "Ligar avisos"}</Button>}
          {estado === "ligado" && (
            <>
              <Button variant="secondary" onClick={testar} disabled={ocupado}>Mandar um teste</Button>
              <Button variant="ghost" onClick={desligar} disabled={ocupado}>Desligar</Button>
            </>
          )}
        </div>
      </div>
      {msg && <p aria-live="polite" className="px-5 pb-5 text-sm text-grafite-2">{msg}</p>}
    </Card>
  );
}
