"use client";

import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Dialog } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sidebar } from "@/components/painel/sidebar";
import { AvisoAssinatura } from "@/components/painel/assinatura";
import { minhaConta } from "@/lib/acoes-conta";
import { clearDraft, draftToKnowledge, loadDraft } from "@/lib/onboarding-draft";
import { usePanel, useHydrated } from "@/lib/store";

export function PanelShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = usePanel((s) => s.session);
  const signInAccount = usePanel((s) => s.signInAccount);
  const mode = usePanel((s) => s.mode);
  const reload = usePanel((s) => s.reload);
  const syncError = usePanel((s) => s.syncError);
  const dismissSyncError = usePanel((s) => s.dismissSyncError);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Sem sessão neste navegador (outro aparelho, voltou depois de confirmar o
  // e-mail): pergunta ao servidor quem está logado antes de mandar ao login.
  useEffect(() => {
    if (!hydrated || session) return;
    let vivo = true;
    minhaConta()
      .catch(() => null)
      .then((conta) => {
        if (!vivo) return;
        if (conta) signInAccount(conta);
        else router.replace("/login");
      });
    return () => {
      vivo = false;
    };
  }, [hydrated, session, signInAccount, router]);

  // Conta que já estava aberta neste navegador: busca o que mudou no banco
  // desde a última visita (outro aparelho, outra aba).
  useEffect(() => {
    if (hydrated && mode === "conta") void reload();
  }, [hydrated, mode, reload]);

  // Conta criada pelo Google depois do mini-formulário da landing: o que a
  // pessoa preencheu lá vira a base de conhecimento, se ainda estiver vazia.
  const knowledgeVazia = usePanel((s) => s.knowledge.updatedAt === null);
  const saveKnowledge = usePanel((s) => s.saveKnowledge);
  useEffect(() => {
    if (!hydrated || mode !== "conta" || !knowledgeVazia) return;
    const draft = loadDraft();
    if (!draft) return;
    clearDraft();
    saveKnowledge(draftToKnowledge(draft));
  }, [hydrated, mode, knowledgeVazia, saveKnowledge]);

  // Atualiza sozinho: a cada 10 s (com a aba à vista) pergunta ao servidor se
  // algo mudou, e na hora em que a pessoa volta para a aba.
  useEffect(() => {
    if (!hydrated || mode !== "conta") return;
    let ultimo: string | null = null;
    let vivo = true;
    async function conferir() {
      if (document.visibilityState !== "visible") return;
      const r = await fetch("/api/painel/carimbo", { cache: "no-store" }).catch(() => null);
      if (!vivo || !r) return;
      if (r.status === 401) return void reload(); // sessão acabou: o reload leva ao login
      if (!r.ok) return;
      const { carimbo } = (await r.json()) as { carimbo: string };
      if (ultimo !== null && carimbo !== ultimo) await reload();
      ultimo = carimbo;
    }
    void conferir();
    const timer = setInterval(conferir, 10_000);
    document.addEventListener("visibilitychange", conferir);
    return () => {
      vivo = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", conferir);
    };
  }, [hydrated, mode, reload]);

  // Mensagens sem ler aparecem no título da aba: "(3) Atenddo".
  const naoLidas = usePanel((s) => s.conversations.reduce((t, c) => t + (c.unread || 0), 0));
  const pathname = usePathname();
  useEffect(() => {
    // Espera o Next.js trocar o título da página nova antes de pôr o número.
    const t = setTimeout(() => {
      const base = document.title.replace(/^\(\d+\) /, "");
      document.title = naoLidas ? `(${naoLidas}) ${base}` : base;
    }, 300);
    return () => clearTimeout(t);
  }, [naoLidas, pathname]);

  const ready = hydrated && !!session;

  return (
    <div className="min-h-screen">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-brand-600 px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      <aside className={`fixed inset-y-0 left-0 hidden w-64 border-r border-pauta ${ready ? "lg:block" : ""}`}>
        <Sidebar />
      </aside>

      {mobileOpen && (
        <Dialog onClose={() => setMobileOpen(false)} labelledBy="menu-titulo" placement="left" className="h-full w-64 overflow-y-auto shadow-xl lg:hidden">
          <h2 id="menu-titulo" className="sr-only">Menu do painel</h2>
          <Sidebar onNavigate={() => setMobileOpen(false)} />
        </Dialog>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-pauta bg-folha px-4 lg:hidden">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Abrir menu" aria-expanded={mobileOpen}>
            <Menu className="h-5 w-5" />
          </button>
          <span translate="no" className="ml-2 flex-1 font-extrabold text-brand-700">{BRAND.name}</span>
          <ThemeToggle />
        </header>
        {/*
          O layout sempre renderiza {children} (o Next.js precisa ver cada página
          para validar a navegação). As páginas leem dados do navegador e a hora
          atual, então ficam num <Suspense>: no servidor sai o "Carregando…" e o
          conteúdo real aparece no cliente. Sem sessão, ele fica oculto até o
          redirecionamento para o login.
        */}
        <div aria-live="polite">
          {syncError && (
            <div role="alert" className="mx-auto mt-4 flex max-w-6xl items-start gap-3 px-4 sm:px-8">
              <p className="flex-1 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                Não deu para salvar a última mudança: {syncError} O painel voltou a mostrar o que está salvo.
              </p>
              <button onClick={dismissSyncError} className="mt-1.5 rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Fechar aviso">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        {ready && <AvisoAssinatura />}
        <Suspense fallback={<Loading />}>
          <main id="conteudo" tabIndex={-1} key={ready ? "ready" : "boot"} hidden={!ready} className="mx-auto max-w-6xl px-4 py-8 outline-none sm:px-8">
            {children}
          </main>
          {!ready && <Loading />}
        </Suspense>
      </div>
    </div>
  );
}


function Loading() {
  return (
    <div role="status" className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">
      Carregando…
    </div>
  );
}
