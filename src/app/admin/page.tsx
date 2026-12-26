import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ETAPAS, contasDoFunil, souAdmin, type ContaDoFunil, type Etapa } from "@/db/admin";
import { BRAND, PLANO } from "@/lib/brand";
import { Logo } from "@/components/logo";

// Administração do Atenddo: o funil das contas e quem chamar em cada etapa.
// Só para os e-mails em ADMIN_EMAILS; para o resto, a página não existe.

export const metadata: Metadata = { title: `Administração | ${BRAND.name}`, robots: { index: false, follow: false } };

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-grafite-2">Carregando…</p>}>
      <Funil searchParams={searchParams} />
    </Suspense>
  );
}

const FUSO = "America/Sao_Paulo";
const diaCurto = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: FUSO, day: "numeric", month: "short" });
const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
function relativo(d: Date, agora: Date) {
  const dias = Math.round((d.getTime() - agora.getTime()) / 864e5);
  if (Math.abs(dias) >= 1) return rtf.format(dias, "day");
  const horas = Math.round((d.getTime() - agora.getTime()) / 3600e3);
  return horas === 0 ? "agora" : rtf.format(horas, "hour");
}

const primeiroNome = (c: ContaDoFunil) => c.pessoa.trim().split(/\s+/)[0] || "";

// Mensagem pronta para cada etapa, para abrir o WhatsApp já escrita.
function mensagem(c: ContaDoFunil) {
  const oi = `Oi${primeiroNome(c) ? `, ${primeiroNome(c)}` : ""}! Aqui é da ${BRAND.name}.`;
  const corpo: Record<Etapa, string> = {
    criou: "Vi que você criou sua conta. Quer uma ajuda para configurar a assistente?",
    configurou: "Vi que você já configurou a assistente. Quer começar o teste grátis de 7 dias? Te ajudo a conectar o WhatsApp.",
    "em-teste": "Como está indo o seu teste? Posso ajudar em alguma coisa?",
    "teste-acabou": "Seu teste grátis acabou. O que achou? Se quiser continuar, te ajudo a assinar.",
    aguardando: "Vi que a sua fatura ainda está em aberto. Precisa de ajuda com o pagamento?",
    assinante: "Tudo certo com a sua assistente? Qualquer coisa, é só chamar.",
    saiu: "Vi que você cancelou. Pode me contar o motivo? Ajuda muito a gente a melhorar.",
  };
  return `${oi} ${corpo[c.etapa]}`;
}

function quando(c: ContaDoFunil, agora: Date) {
  switch (c.etapa) {
    case "em-teste":
      return `Teste acaba ${relativo(c.testeAte!, agora)}`;
    case "teste-acabou":
      return `Teste acabou ${relativo(c.testeAte!, agora)}`;
    case "assinante":
      return `Pago até ${diaCurto(c.assinaturaAte!)}`;
    case "saiu":
      return c.assinaturaAte! > agora ? `Cancelou; atende até ${diaCurto(c.assinaturaAte!)}` : `Venceu ${relativo(c.assinaturaAte!, agora)}`;
    default:
      return `Criou ${relativo(c.criadaEm, agora)}`;
  }
}

async function Funil({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  if (!(await souAdmin())) notFound();
  const sp = await searchParams;
  const etapa = ETAPAS.find((e) => e.id === sp.etapa)?.id ?? null;
  const busca = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";

  const contas = await contasDoFunil();
  const agora = new Date();
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e.id, contas.filter((c) => c.etapa === e.id).length])) as Record<Etapa, number>;

  // Conversão do teste: de quem já terminou o teste (ou assinou antes de acabar), quantos assinaram.
  const terminaram = contas.filter((c) => c.testeAte && (c.testeAte <= agora || c.assinaturaAte));
  const assinaram = terminaram.filter((c) => c.assinaturaAte).length;

  let lista = etapa ? contas.filter((c) => c.etapa === etapa) : contas;
  if (busca) lista = lista.filter((c) => [c.negocio, c.pessoa, c.email, c.contatoEmail ?? "", c.whatsapp ?? ""].some((v) => v.toLowerCase().includes(busca)));
  if (etapa === "em-teste") lista = [...lista].sort((a, b) => a.testeAte!.getTime() - b.testeAte!.getTime());
  if (etapa === "teste-acabou") lista = [...lista].sort((a, b) => b.testeAte!.getTime() - a.testeAte!.getTime());

  const link = (e: Etapa | null) => {
    const p = new URLSearchParams();
    if (e) p.set("etapa", e);
    if (busca) p.set("q", busca);
    return `/admin${p.size ? `?${p}` : ""}`;
  };
  const atual = ETAPAS.find((e) => e.id === etapa);

  return (
    <div className="min-h-screen">
      <header className="border-b border-pauta bg-folha">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <p className="flex items-center gap-3">
            <Logo className="h-7" /> <span className="text-grafite-2">administração</span>
          </p>
          <Link href="/painel" className="text-sm font-bold text-brand-700 hover:underline">Ir para o meu painel</Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        <h1 className="text-[2rem] font-extrabold tracking-[-0.02em]">Funil das contas</h1>
        <dl className="mt-4 flex flex-wrap gap-x-10 gap-y-3">
          <div>
            <dt className="text-sm text-grafite-2">Contas</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{contas.length}</dd>
          </div>
          <div>
            <dt className="text-sm text-grafite-2">Receita por mês</dt>
            <dd className="text-2xl font-extrabold tabular-nums">R$ {(porEtapa.assinante * PLANO.preco).toLocaleString("pt-BR")}</dd>
          </div>
          <div>
            <dt className="text-sm text-grafite-2">Assinaram depois do teste</dt>
            <dd className="text-2xl font-extrabold tabular-nums">
              {terminaram.length ? `${Math.round((assinaram / terminaram.length) * 100)}%` : "–"}
              <span className="ml-2 text-sm font-normal text-grafite-2">{assinaram} de {terminaram.length}</span>
            </dd>
          </div>
        </dl>

        {/* Etapas do funil: cada uma filtra a lista abaixo. */}
        <nav aria-label="Etapas do funil" className="mt-8 border-y border-pauta">
          <ol className="flex flex-wrap">
            <li>
              <Link href={link(null)} aria-current={!etapa ? "page" : undefined} className={`block px-4 py-3 text-sm ${!etapa ? "bg-brand-50 font-bold text-brand-700" : "text-grafite-2 hover:text-brand-700"}`}>
                Todas <span className="tabular-nums">{contas.length}</span>
              </Link>
            </li>
            {ETAPAS.map((e) => (
              <li key={e.id}>
                <Link
                  href={link(e.id)}
                  aria-current={etapa === e.id ? "page" : undefined}
                  className={`block px-4 py-3 text-sm ${etapa === e.id ? "bg-brand-50 font-bold text-brand-700" : "text-grafite-2 hover:text-brand-700"}`}
                >
                  {e.nome} <span className={`tabular-nums ${e.id === "teste-acabou" && porEtapa[e.id] ? "marca-texto font-bold text-grafite" : ""}`}>{porEtapa[e.id]}</span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <p className="text-sm text-grafite-2">{atual ? atual.dica : "Todas as contas, das mais novas para as mais antigas."}</p>
          <form action="/admin" className="flex w-full gap-2 sm:w-auto">
            {etapa && <input type="hidden" name="etapa" value={etapa} />}
            <label className="sr-only" htmlFor="busca">Buscar conta</label>
            <input
              id="busca"
              name="q"
              type="search"
              defaultValue={busca}
              placeholder="Negócio, nome, e-mail ou WhatsApp…"
              autoComplete="off"
              spellCheck={false}
              className="h-10 min-w-0 flex-1 rounded-md border sm:w-72 sm:flex-none border-pauta bg-folha px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <button className="h-10 rounded-md border border-pauta bg-folha px-4 text-sm font-bold text-brand-700 hover:bg-brand-50">Buscar</button>
          </form>
        </div>

        {lista.length === 0 ? (
          <p className="mt-10 text-grafite-2">{busca ? "Nenhuma conta com essa busca nesta etapa." : "Nenhuma conta nesta etapa."}</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[10px] border border-pauta bg-folha">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-pauta text-grafite-2">
                <tr>
                  <th scope="col" className="px-4 py-3 font-bold">Negócio</th>
                  <th scope="col" className="px-4 py-3 font-bold">Contato</th>
                  <th scope="col" className="px-4 py-3 font-bold">Situação</th>
                  <th scope="col" className="px-4 py-3 font-bold">Uso</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pauta">
                {lista.map((c) => {
                  const zap = c.whatsapp ? `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(mensagem(c))}` : null;
                  const email = c.contatoEmail || c.email;
                  return (
                    <tr key={c.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-bold text-grafite">{c.negocio}</p>
                        <p className="text-grafite-2">{c.pessoa || "Sem nome"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="break-all text-grafite">{email}</p>
                        <p className="tabular-nums text-grafite-2">{c.whatsapp ? formatarWhatsapp(c.whatsapp) : "Sem WhatsApp"}</p>
                      </td>
                      <td className="px-4 py-3">
                        {!etapa && <p className="font-bold text-grafite">{ETAPAS.find((e) => e.id === c.etapa)!.nome}</p>}
                        <p className="text-grafite-2">{quando(c, agora)}</p>
                        {c.ultimoAcesso && <p className="text-grafite-2">Último acesso {relativo(c.ultimoAcesso, agora)}</p>}
                      </td>
                      <td className="px-4 py-3 text-grafite-2">
                        <p>{c.configurou ? "Configurou o negócio" : "Não configurou"}</p>
                        <p>{c.whatsappConectado ? "WhatsApp conectado" : "WhatsApp não conectado"}{c.googleConectado ? ", Google Agenda" : ""}</p>
                        <p className="tabular-nums">{c.conversasReais} {c.conversasReais === 1 ? "conversa" : "conversas"} com clientes</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {zap ? (
                          <a href={zap} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center whitespace-nowrap rounded-md bg-brand-600 px-3 font-bold text-sobre-tinta hover:bg-brand-500">
                            Chamar no WhatsApp
                          </a>
                        ) : (
                          <a
                            href={`mailto:${email}?subject=${encodeURIComponent(`Sua conta na ${BRAND.name}`)}&body=${encodeURIComponent(mensagem(c))}`}
                            className="inline-flex h-9 items-center whitespace-nowrap rounded-md border border-pauta px-3 font-bold text-brand-700 hover:bg-brand-50"
                          >
                            Mandar e-mail
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

function formatarWhatsapp(d: string) {
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : `+${d}`;
}
