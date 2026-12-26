import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/logo";
import { CONTATO_EMAIL, EMPRESA } from "@/lib/brand";

// Páginas legais (Termos e Privacidade): texto corrido, fácil de ler e de imprimir.
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-papel text-grafite">
      <header className="border-b border-pauta">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/" className="rounded-md"><Logo className="h-7" /></Link>
          <ThemeToggle />
        </div>
      </header>
      <main id="conteudo" className="legal mx-auto max-w-3xl px-5 py-12 sm:px-8">{children}</main>
      <footer className="border-t border-pauta">
        <nav className="mx-auto flex max-w-3xl flex-wrap gap-x-6 gap-y-2 px-5 py-8 text-sm text-grafite-2 sm:px-8" aria-label="Páginas legais">
          <Link href="/termos" className="hover:text-brand-700 hover:underline">Termos de Uso</Link>
          <Link href="/privacidade" className="hover:text-brand-700 hover:underline">Política de Privacidade</Link>
          <Link href="/" className="hover:text-brand-700 hover:underline">Voltar ao site</Link>
        </nav>
        {EMPRESA && <p className="mx-auto max-w-3xl px-5 pb-8 text-xs text-grafite-2 sm:px-8">{EMPRESA} · {CONTATO_EMAIL}</p>}
      </footer>
    </div>
  );
}
