"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { concluirCadastroWhatsapp, configCadastroWhatsapp } from "@/lib/acoes-painel";

// Botão "Conectar WhatsApp": abre a janela da Meta (Cadastro Incorporado). O
// cliente entra com o Facebook dele, escolhe ou cria a conta do WhatsApp e
// confirma o número. Quem já usa o app WhatsApp Business no celular pode
// continuar usando (coexistência). No fim, a Meta devolve um código que o
// servidor troca pelo acesso à conta.

type FB = {
  init(p: { appId: string; autoLogAppEvents: boolean; xfbml: boolean; version: string }): void;
  login(cb: (r: { authResponse?: { code?: string } | null }) => void, opcoes: object): void;
};
declare global {
  interface Window {
    FB?: FB;
    fbAsyncInit?: () => void;
  }
}

let sdk: Promise<FB> | null = null;
function carregarSdk(appId: string, versao: string): Promise<FB> {
  sdk ??= new Promise<FB>((ok, falha) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version: versao });
      ok(window.FB!);
    };
    const s = document.createElement("script");
    s.src = "https://connect.facebook.net/pt_BR/sdk.js";
    s.async = true;
    s.crossOrigin = "anonymous";
    s.onerror = () => {
      sdk = null;
      falha(new Error("sdk"));
    };
    document.body.appendChild(s);
  });
  return sdk;
}

// O que a janela da Meta conta pelo postMessage (tipo WA_EMBEDDED_SIGNUP).
type Sessao = { contaId?: string; numeroId?: string; cancelou?: boolean; erro?: string; avisos: string[] };

function daMeta(origem: string) {
  try {
    const h = new URL(origem).hostname;
    return h === "facebook.com" || h.endsWith(".facebook.com");
  } catch {
    return false;
  }
}

export function CadastroWhatsapp({ aoConectar }: { aoConectar: () => Promise<void> | void }) {
  const [estado, setEstado] = useState<"carregando" | "pronto" | "janela" | "ligando" | "indisponivel">("carregando");
  const [erro, setErro] = useState("");
  const pronto = useRef<{ fb: FB; configId: string } | null>(null);

  // Carrega antes do clique: o navegador só deixa abrir a janela da Meta se
  // ela abrir no mesmo instante do clique.
  useEffect(() => {
    let vivo = true;
    (async () => {
      const config = await configCadastroWhatsapp().catch(() => null);
      if (!config) return vivo && setEstado("indisponivel");
      try {
        const fb = await carregarSdk(config.appId, config.versao);
        pronto.current = { fb, configId: config.configId };
        if (vivo) setEstado("pronto");
      } catch {
        if (!vivo) return;
        setEstado("indisponivel");
        setErro("Não deu para carregar a janela da Meta. Confira a internet ou desative o bloqueador de anúncios nesta página e recarregue.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  function conectar() {
    if (!pronto.current) return;
    const { fb, configId: config_id } = pronto.current;
    setErro("");
    setEstado("janela");

    const sessao: Sessao = { avisos: [] };
    const ouvir = (ev: MessageEvent) => {
      if (!daMeta(ev.origin)) return;
      try {
        // Vem como texto JSON; por garantia, aceita também objeto.
        const d = (typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data) as {
          type?: string;
          event?: string;
          data?: { waba_id?: string; phone_number_id?: string; error_message?: string };
        } | null;
        if (!d || typeof d !== "object") return;
        if (d.type !== "WA_EMBEDDED_SIGNUP") return;
        // Para o diagnóstico, se der erro: que avisos a janela mandou.
        sessao.avisos.push(String(d.event ?? "?").slice(0, 40));
        if (d.event?.startsWith("FINISH")) {
          sessao.contaId = d.data?.waba_id ?? sessao.contaId;
          sessao.numeroId = d.data?.phone_number_id ?? sessao.numeroId;
        } else if (d.event === "CANCEL") sessao.cancelou = true;
        else if (d.event === "ERROR") sessao.erro = d.data?.error_message;
      } catch {
        // mensagem que não é do cadastro
      }
    };
    window.addEventListener("message", ouvir);

    // O SDK da Meta não aceita função async aqui.
    fb.login(
      (resposta) => {
        void (async () => {
          const codigo = resposta.authResponse?.code;
          // O aviso da janela às vezes chega logo depois do código.
          for (let i = 0; i < 25 && codigo && !sessao.contaId; i++) await new Promise((r) => setTimeout(r, 300));
          window.removeEventListener("message", ouvir);
          if (!codigo) {
            setEstado("pronto");
            if (sessao.erro) setErro(`A Meta avisou um problema: ${sessao.erro}`);
            else if (!sessao.cancelou) setErro("A janela da Meta fechou antes de terminar. Para conectar, vá até o fim e clique em Concluir.");
            return;
          }
          setEstado("ligando");
          const r = await concluirCadastroWhatsapp({ codigo, contaId: sessao.contaId, numeroId: sessao.numeroId, avisos: sessao.avisos.join(",") }).catch(() => ({
            ok: false as const,
            erro: "Sem conexão com o servidor. Tente de novo.",
          }));
          setEstado("pronto");
          if (!r.ok) return setErro(r.erro);
          await aoConectar();
        })();
      },
      {
        config_id,
        response_type: "code",
        override_default_response_type: true,
        extras: { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" },
      },
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-grafite-2">
        Uma janela da Meta vai pedir para você entrar com o Facebook e confirmar o número do negócio. Se você já usa o app
        WhatsApp Business no celular, pode continuar usando: a assistente responde junto, e quando você responder pelo
        celular, ela sai daquela conversa.
      </p>
      {estado === "indisponivel" && !erro ? (
        <p className="text-sm text-grafite-2">A conexão pelo painel ainda não está disponível. Fale com a gente que ligamos o número junto com você.</p>
      ) : (
        <Button onClick={conectar} disabled={estado !== "pronto"}>
          {estado === "carregando" ? "Carregando…" : estado === "janela" ? "Termine na janela da Meta…" : estado === "ligando" ? "Ligando o número…" : "Conectar WhatsApp"}
        </Button>
      )}
      <p aria-live="polite" className="text-sm text-red-600">{erro}</p>
    </div>
  );
}
