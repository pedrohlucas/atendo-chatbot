import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { HeroDemo } from "@/components/site/hero-demo";
import { QuickSetupForm } from "@/components/site/quick-setup-form";
import { SegmentExamples } from "@/components/site/segment-examples";
import { BRAND } from "@/lib/brand";

// Landing page. Mesma identidade do painel ("mesa da recepção"): quem compra
// reconhece o produto ao entrar nele.

const DAY = [
  { time: "7:12", text: "Respondeu quanto custa a consulta, antes de a recepção abrir." },
  { time: "9:30", text: "Remarcou a consulta da Dona Ana para quinta, sem nenhuma ligação." },
  { time: "12:45", text: "Na hora do almoço, três pessoas perguntaram sobre convênio. Todas tiveram resposta." },
  { time: "15:20", text: "Um paciente reclamou de atraso. Ela passou a conversa para você, com o resumo do que aconteceu.", you: true },
  { time: "22:05", text: "Marcou uma limpeza para sábado às 9h e mandou o lembrete." },
];

const PLANS = [
  {
    name: "Essencial",
    price: "197",
    for: "Para quem está começando a atender pelo WhatsApp.",
    items: ["1 número de WhatsApp", "Até 500 conversas por mês", "Agenda no painel", "Relatórios de atendimento"],
  },
  {
    name: "Profissional",
    price: "347",
    for: "Para quem tem agenda cheia e muita mensagem.",
    items: ["1 número de WhatsApp", "Conversas ilimitadas", "Integração com Google Agenda", "Suporte prioritário"],
    featured: true,
  },
];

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
    q: "E os dados dos meus clientes?",
    a: "As conversas ficam acessíveis só para a sua equipe, e você decide por quanto tempo elas ficam guardadas, de acordo com a LGPD.",
  },
  {
    q: "Tem fidelidade?",
    a: "Não. Você paga por mês e pode cancelar quando quiser, direto no painel.",
  },
];

export default function LandingPage() {
  return (
    <div className="bg-papel text-grafite">
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-md bg-brand-600 px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Pular para o conteúdo
      </a>

      <header className="sticky top-0 z-40 border-b border-pauta bg-papel/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5 sm:px-8">
          <Link href="/" translate="no" className="text-xl font-extrabold tracking-[-0.02em] text-brand-700">
            {BRAND.name}
          </Link>
          <nav aria-label="Seções" className="hidden flex-1 gap-6 text-[0.9375rem] md:flex">
            <a href="#como-funciona" className="hover:text-brand-700">Como funciona</a>
            <a href="#montar" className="hover:text-brand-700">Montar a assistente</a>
            <a href="#planos" className="hover:text-brand-700">Planos</a>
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
              <a href="#montar" className="inline-flex h-12 items-center rounded-md bg-brand-600 px-6 font-bold text-white transition-colors hover:bg-brand-500">
                Montar minha assistente
              </a>
              <Link href="/login" className="inline-flex h-12 items-center rounded-md border border-pauta bg-folha px-6 font-bold text-brand-700 transition-colors hover:border-brand-200">
                Ver o painel de exemplo
              </Link>
            </div>
            <p className="mt-4 text-sm text-grafite-2">Leva uns 2 minutos. Nada é cobrado antes de você escolher o plano.</p>
          </div>
          <HeroDemo />
        </section>

        {/* Um dia da assistente */}
        <section id="como-funciona" aria-labelledby="dia-titulo" className="scroll-mt-20 border-y border-pauta bg-folha">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 id="dia-titulo" className="text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
                Um dia de trabalho da assistente
              </h2>
              <p className="mt-4 max-w-[40ch] text-pretty text-grafite-2">
                Ela responde com o que você ensinou: serviços, preços, horários, convênios e regras da casa. O que foge
                disso, ela passa para você.
              </p>
            </div>
            <ol className="border-t-2 border-grafite">
              {DAY.map((d) => (
                <li key={d.time} className="grid grid-cols-[4.5rem_1fr] border-b border-pauta">
                  <span className="border-r border-red-200 py-4 pr-4 text-right font-bold text-brand-700">{d.time}</span>
                  <span className="py-4 pl-5 text-[1.0625rem] leading-snug">
                    {d.you ? <span className="marca-texto">{d.text}</span> : d.text}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Exemplos por segmento */}
        <section aria-labelledby="segmentos-titulo" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 id="segmentos-titulo" className="max-w-[24ch] text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">
            Fala a língua do seu tipo de negócio
          </h2>
          <p className="mb-8 mt-4 max-w-[52ch] text-grafite-2">Escolha um segmento e veja uma conversa típica.</p>
          <SegmentExamples />
        </section>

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

        {/* Planos */}
        <section id="planos" aria-labelledby="planos-titulo" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:px-8">
          <h2 id="planos-titulo" className="text-balance text-[2rem] font-extrabold leading-tight tracking-[-0.02em]">Planos</h2>
          <p className="mt-4 text-grafite-2">Sem fidelidade e sem taxa de instalação.</p>
          <div className="mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
            {PLANS.map((p) => (
              <div
                key={p.name}
                className={p.featured ? "rounded-[10px] border-2 border-brand-600 bg-folha p-7" : "rounded-[10px] border border-pauta bg-folha p-7"}
              >
                <h3 className="text-xl font-extrabold">{p.name}</h3>
                <p className="mt-1 text-grafite-2">{p.for}</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className="text-grafite-2">R$</span>
                  <span className="text-[2.75rem] font-extrabold leading-none tracking-[-0.02em] text-brand-700">{p.price}</span>
                  <span className="text-grafite-2">por mês</span>
                </p>
                <ul className="mt-6 divide-y divide-pauta border-y border-pauta">
                  {p.items.map((it) => (
                    <li key={it} className="py-2.5">{it}</li>
                  ))}
                </ul>
                <Link
                  href={`/cadastro?plano=${p.name.toLowerCase()}`}
                  className={
                    p.featured
                      ? "mt-7 inline-flex h-11 w-full items-center justify-center rounded-md bg-brand-600 font-bold text-white transition-colors hover:bg-brand-500"
                      : "mt-7 inline-flex h-11 w-full items-center justify-center rounded-md border border-pauta font-bold text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50"
                  }
                >
                  Assinar o {p.name}
                </Link>
              </div>
            ))}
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
          <p>
            <span translate="no" className="font-extrabold text-brand-700">{BRAND.name}</span>, atendimento automático para pequenos negócios.
          </p>
          <Link href="/login" className="font-bold text-brand-700 hover:underline">Entrar no painel</Link>
        </div>
      </footer>
    </div>
  );
}
