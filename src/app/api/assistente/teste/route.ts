import Anthropic from "@anthropic-ai/sdk";
import { and, eq, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { negocios } from "@/db/schema";
import { meuNegocio } from "@/db/painel";
import { TESTES_POR_DIA, atendendo, situacaoDaAssinatura } from "@/lib/assinatura";
import { iaConfigurada, responder } from "@/lib/assistente/responder";
import { emptyKnowledgeBase } from "@/lib/knowledge-schema";
import type { BotPersona, KnowledgeBase } from "@/lib/types";

// Chat de teste da página "Assistente": a pessoa escreve como se fosse um
// cliente e a assistente responde com a IA, usando a base de conhecimento
// salva no banco e o jeito de falar que está na tela (mesmo sem salvar, para
// dar para testar antes). A resposta chega aos pedaços, em texto puro.


// Teto simples por negócio, para um laço no navegador não virar conta alta.
const POR_MINUTO = 20;
const uso = new Map<string, number[]>();
function dentroDoLimite(id: string) {
  const agora = Date.now();
  const recentes = (uso.get(id) ?? []).filter((t) => agora - t < 60_000);
  if (recentes.length >= POR_MINUTO) return false;
  recentes.push(agora);
  uso.set(id, recentes);
  return true;
}

// Sem teste nem assinatura, o chat de teste tem um teto por dia (horário de
// Brasília). A conta é feita no banco, numa operação só, para valer entre abas.
async function cabeMaisUmTeste(negocioId: string) {
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const r = await db()
    .update(negocios)
    .set({ testesDia: hoje, testesNoDia: sql`case when ${negocios.testesDia} = ${hoje} then ${negocios.testesNoDia} + 1 else 1 end` })
    .where(and(eq(negocios.id, negocioId), or(isNull(negocios.testesDia), ne(negocios.testesDia, hoje), lt(negocios.testesNoDia, TESTES_POR_DIA))))
    .returning({ id: negocios.id });
  return r.length > 0;
}

type PedidoDoChat = { persona?: Partial<BotPersona>; mensagens?: { from?: string; text?: string }[] };

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const lista = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20).map((x) => texto(x, 120)) : []);

function personaDoPedido(p: Partial<BotPersona> | undefined): BotPersona {
  return {
    name: texto(p?.name, 60),
    avatar: "",
    color: "",
    tone: p?.tone === "formal" || p?.tone === "descontraido" ? p.tone : "amigavel",
    greeting: texto(p?.greeting, 500),
    useEmojis: p?.useEmojis !== false,
    allowedTopics: lista(p?.allowedTopics),
    forbiddenTopics: lista(p?.forbiddenTopics),
    handoffRule: texto(p?.handoffRule, 500),
    updatedAt: null,
  };
}

const erro = (status: number, mensagem: string) =>
  new Response(mensagem, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

export async function POST(request: Request) {
  // Sem chave configurada, o painel volta para a prévia com regras simples.
  if (!iaConfigurada()) return erro(503, "sem-ia");

  const atual = await meuNegocio().catch(() => null);
  if (!atual) return erro(401, "Sua sessão expirou. Entre de novo para testar a assistente.");
  if (!dentroDoLimite(atual.negocio.id)) return erro(429, "Muitas mensagens em pouco tempo. Espere um minuto e tente de novo.");

  const pedido = (await request.json().catch(() => null)) as PedidoDoChat | null;
  const conversa = (pedido?.mensagens ?? []).slice(-40).map((m) => ({
    autor: m.from === "bot" ? ("bot" as const) : ("cliente" as const),
    texto: texto(m.text, 1500),
  }));
  if (conversa.at(-1)?.autor !== "cliente" || !conversa.at(-1)!.texto.trim()) return erro(400, "Escreva uma mensagem para testar.");

  const assinatura = situacaoDaAssinatura(atual.negocio.testeAte, atual.negocio.assinaturaAte);
  if (!atendendo(assinatura) && !(await cabeMaisUmTeste(atual.negocio.id))) {
    return erro(
      429,
      assinatura.situacao === "vencida"
        ? `Você chegou ao limite de ${TESTES_POR_DIA} mensagens de teste por dia. Amanhã libera de novo, ou assine para testar à vontade.`
        : `Você chegou ao limite de ${TESTES_POR_DIA} mensagens de teste por dia. Amanhã libera de novo, ou comece o teste grátis de 7 dias para testar à vontade.`,
    );
  }

  const kb = (atual.negocio.conhecimento as KnowledgeBase | null) ?? { ...emptyKnowledgeBase(), businessName: atual.negocio.nome };
  const gen = responder({
    negocioId: atual.negocio.id,
    kb,
    persona: personaDoPedido(pedido?.persona),
    historico: conversa,
    contexto: "Esta é uma conversa de teste no painel: o telefone do cliente não é conhecido, peça se precisar.",
    signal: request.signal,
  });

  const encoder = new TextEncoder();
  const corpo = new ReadableStream<Uint8Array>({
    async start(controller) {
      let escreveu = false;
      try {
        for await (const pedaco of gen) {
          escreveu = true;
          controller.enqueue(encoder.encode(pedaco));
        }
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("[assistente]", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
          controller.enqueue(encoder.encode(escreveu ? "\n\n(A resposta foi interrompida.)" : "A assistente não respondeu agora. Tente de novo em instantes."));
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      void gen.return({ mudouAgenda: false, chamouEquipe: false });
    },
  });

  return new Response(corpo, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
