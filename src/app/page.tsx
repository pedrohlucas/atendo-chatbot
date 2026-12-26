import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { ComoFunciona } from "@/components/site/como-funciona";
import { QuickSetupForm } from "@/components/site/quick-setup-form";
import { SegmentExamples } from "@/components/site/segment-examples";
import { AlemDeResponder } from "@/components/site/alem-de-responder";
import { BRAND, EMPRESA, PLANO, linkWhatsappVendas } from "@/lib/brand";
import { Logo } from "@/components/logo";

// Landing page. Mesma identidade do painel ("mesa da recepção"): quem compra
// reconhece o produto ao entrar nele.

const FAQ = [
  {
    q: "Preciso deixar um celular ligado?",
    a: "Não. A assistente usa a API oficial do WhatsApp, da Meta, e funciona na nuvem. Seu número continua sendo seu.",
  },
  {
    q: "E quando ela não souber responder?",
    a: "Ela avisa o cliente que alguém da equipe vai responder e a conversa aparece no seu painel, em destaque. Você assume dali.",
  },
  {
    q: "Ela pode dar diagnóstico ou orientação jurídica?",
    a: "Não. Você define o que ela nunca deve falar. Para clínicas e escritórios, orientação médica e jurídica já vêm bloqueadas.",
  },
  {
    q: "E se o cliente mandar áudio?",
    a: "Ela ouve, entende e responde por escrito. No painel, a conversa mostra o que a pessoa falou, para você ler sem precisar ouvir.",
  },
  {
    q: "Ela lembra o cliente do horário?",
    a: "Sim. Na manhã da véspera, quem tem horário recebe um lembrete pelo WhatsApp do seu negócio. A pessoa pode responder ali mesmo para remarcar ou cancelar.",
  },
  {
    q: "E os dados dos meus clientes?",
    a: "As conversas ficam acessíveis só para a sua equipe e não são vendidas nem usadas para anúncios. Se você excluir a conta, tudo é apagado. Os detalhes estão na Política de Privacidade.",
  },
  {
    q: "Tem fidelidade?",
    a: "Não. Você paga por mês e pode cancelar quando quiser, direto no painel.",
  },
];

export default function LandingPage() {
  const whatsapp = linkWhatsappVendas();
  return (
    <div className="bg-papel text-grafite">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-brand-600 px-4 py-2 font-bold text-sobre-tinta focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      <header className="sticky top-0 z-40 border-b border-pauta bg-papel/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8">
          <Link href="/" className="rounded-md">
            <Logo className="h-8" />
          </Link>
          <nav aria-label="Seções" className="hidden flex-1 gap-6 text-[0.9375rem] md:flex">
            <a href="#como-funciona" className="hover:text-brand-700">Como funciona</a>
            <a href="#montar" className="hover:text-brand-700">Montar a assistente</a>
            <a href="#preco" className="hover:text-brand-700">Preço</a>
            <a href="#duvidas" className="hover:text-brand-700">Dúvidas</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className="rounded-md px-3 py-2 text-[0.9375rem] font-bold text-brand-700 hover:bg-brand-50">
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1} className="outline-none">
        {/* Abertura */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1fr_1fr] lg:pt-20">
          <div>
            <h1 className="max-w-[15ch] text-balance text-[2.5rem] font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-[3.5rem]">
              Seu WhatsApp responde na hora, até com a recepção fechada.
            </h1>
            <p className="mt-6 max-w-[48ch] text-pretty text-lg leading-relaxed text-grafite-2">
              Uma assistente que conhece seus preços, horários e regras. Ela tira dúvidas, marca na sua agenda e chama
              você quando precisa de uma pessoa. Para clínicas, consultórios e escritórios.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#montar" className="inline-flex h-12 items-center rounded-md bg-brand-600 px-6 font-bold text-sobre-tinta transition-colors hover:bg-brand-500">
                Montar minha assistente
              </a>
              <Link href="/login" className="inline-flex h-12 items-center rounded-md border border-pauta bg-folha px-6 font-bold text-brand-700 transition-colors hover:border-brand-200">
                Ver o painel de exemplo
              </Link>
            </div>
            <p className="mt-4 text-sm text-grafite-2">Leva uns 2 minutos. Nada é cobrado para criar a conta, e você ainda tem 7 dias de teste grátis.</p>
          </div>
          {/* Espaço do celular: ele nasce aqui e desce até "Como funciona" com a rolagem. */}
          <div
            id="hero-celular"
            aria-hidden
            className="mx-auto aspect-[9/19.5] w-[min(260px,62vw)] motion-reduce:hidden"
          />
        </section>

        {/* Como funciona: celular guiado pela rolagem */}
        <ComoFunciona />

        {/* Exemplos por segmento */}
        <section aria-labelledby="segmentos-titulo" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 id="segmentos-titulo" className="max-w-[24ch] text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
            Fala a língua do seu tipo de negócio
          </h2>
          <p className="mb-8 mt-4 max-w-[52ch] text-grafite-2">Escolha um segmento e veja uma conversa típica.</p>
          <SegmentExamples />
        </section>

        {/* Áudio, lembrete e aviso */}
        <AlemDeResponder />

        {/* Mini-formulário */}
        <section id="montar" aria-labelledby="montar-titulo" className="scroll-mt-20 border-y border-pauta bg-folha">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <h2 id="montar-titulo" className="text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
                Monte sua assistente agora
              </h2>
              <p className="mt-4 max-w-[38ch] text-pretty text-grafite-2">
                Conte o básico do seu negócio. Quando você criar a conta, o painel já abre com tudo isso preenchido, sem
                digitar de novo.
              </p>
            </div>
            <QuickSetupForm />
          </div>
        </section>

        {/* Preço: um plano só, com tudo. O valor sai na conversa pelo WhatsApp. */}
        <section id="preco" aria-labelledby="preco-titulo" className="mx-auto grid max-w-6xl scroll-mt-20 gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
          <div>
            <h2 id="preco-titulo" className="text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">Um plano só, com tudo incluído</h2>
            <p className="mt-4 max-w-[38ch] text-pretty text-grafite-2">
              {whatsapp ? "Chame a gente no WhatsApp, conte como é o seu negócio e receba o valor." : "Tudo o que a assistente faz, num plano só."} Sem
              fidelidade e sem taxa de instalação.
            </p>
          </div>
          <div className="max-w-md rounded-[10px] border-2 border-brand-600 bg-folha p-7">
            <p className="text-[1.0625rem] font-bold">O que vem no plano</p>
            <ul className="mt-4 divide-y divide-pauta border-y border-pauta">
              {PLANO.itens.map((it) => (
                <li key={it} className="py-2.5">{it}</li>
              ))}
            </ul>
            {whatsapp ? (
              <>
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-md bg-brand-600 font-bold text-sobre-tinta transition-colors hover:bg-brand-500"
                >
                  Consultar o valor no WhatsApp
                </a>
                <p className="mt-3 text-center text-sm text-grafite-2">
                  Prefere começar já? <Link href="/cadastro" className="font-bold text-brand-700 hover:underline">Crie sua conta</Link>.
                </p>
              </>
            ) : (
              <Link
                href="/cadastro"
                className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-md bg-brand-600 font-bold text-sobre-tinta transition-colors hover:bg-brand-500"
              >
                Criar minha conta
              </Link>
            )}
          </div>
        </section>

        {/* Dúvidas */}
        <section id="duvidas" aria-labelledby="duvidas-titulo" className="scroll-mt-20 border-t border-pauta bg-folha">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.75fr_1.25fr]">
            <h2 id="duvidas-titulo" className="text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
              Dúvidas comuns
            </h2>
            <div className="border-t-2 border-grafite">
              {FAQ.map((f) => (
                <details key={f.q} className="group border-b border-pauta">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.0625rem] font-bold hover:text-brand-700 [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span aria-hidden className="text-xl font-normal text-brand-700 transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="max-w-[60ch] pb-5 text-grafite-2">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-pauta">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-grafite-2 sm:px-8">
          <p className="flex items-center gap-3">
            <Logo className="h-6" />
            <span>{BRAND.tagline}.</span>
          </p>
          <nav aria-label="Rodapé" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/termos" className="hover:text-brand-700 hover:underline">Termos de Uso</Link>
            <Link href="/privacidade" className="hover:text-brand-700 hover:underline">Privacidade</Link>
            <Link href="/login" className="font-bold text-brand-700 hover:underline">Entrar no painel</Link>
          </nav>
          {EMPRESA && <p className="w-full text-xs">{EMPRESA}</p>}
        </div>
      </footer>
    </div>
  );
}
