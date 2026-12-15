"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Sidebar } from "@/components/painel/sidebar";
import { usePanel, useHydrated } from "@/lib/store";

export function PanelShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = usePanel((s) => s.session);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !session) router.replace("/login");
  }, [hydrated, session, router]);

  const ready = hydrated && !!session;

  return (
    <div className="min-h-screen">
      <aside className={`fixed inset-y-0 left-0 hidden w-64 border-r border-pauta ${ready ? "lg:block" : ""}`}>
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 shadow-xl">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center border-b border-pauta bg-folha px-4 lg:hidden">
          <button onClick={() => setMobileOpen((v) => !v)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="Abrir menu">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <span className="ml-2 flex-1 font-extrabold text-brand-700">{BRAND.name}</span>
          <ThemeToggle />
        </header>
        {/*
          O layout sempre renderiza {children} (o Next.js precisa ver cada página
          para validar a navegação). As páginas leem dados do navegador e a hora
          atual, então ficam num <Suspense>: no servidor sai o "Carregando…" e o
          conteúdo real aparece no cliente. Sem sessão, ele fica oculto até o
          redirecionamento para o login.
        */}
        <Suspense fallback={<Loading />}>
          <main key={ready ? "ready" : "boot"} hidden={!ready} className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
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
