import Anthropic from "@anthropic-ai/sdk";
import { meuNegocio } from "@/db/painel";
import { instrucoesDaAssistente } from "@/lib/assistente/prompt";
import { emptyKnowledgeBase } from "@/lib/knowledge-schema";
import type { BotPersona, KnowledgeBase } from "@/lib/types";

// Chat de teste da página "Assistente": a pessoa escreve como se fosse um
// cliente e a assistente responde com a IA, usando a base de conhecimento
// salva no banco e o jeito de falar que está na tela (mesmo sem salvar, para
// dar para testar antes). A resposta chega aos pedaços, em texto puro.

const MODELO = process.env.ATENDDO_MODELO || "claude-opus-5-5";
const MAX_MENSAGENS = 30;
const MAX_TEXTO = 1500;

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

let cliente: Anthropic | null = null;
const anthropic = () => (cliente ??= new Anthropic());

type Pedido = { persona?: Partial<BotPersona>; mensagens?: { from?: string; text?: string }[] };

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
  if (!process.env.ANTHROPIC_API_KEY) return erro(503, "sem-ia");

  const atual = await meuNegocio().catch(() => null);
  if (!atual) return erro(401, "Sua sessão expirou. Entre de novo para testar a assistente.");
  if (!dentroDoLimite(atual.negocio.id)) return erro(429, "Muitas mensagens em pouco tempo. Espere um minuto e tente de novo.");

  const pedido = (await request.json().catch(() => null)) as Pedido | null;
  const historico: Anthropic.MessageParam[] = (pedido?.mensagens ?? [])
    .slice(-MAX_MENSAGENS)
    .map((m) => ({ role: m.from === "bot" ? ("assistant" as const) : ("user" as const), content: texto(m.text, MAX_TEXTO) }))
    .filter((m) => m.content);
  // A conversa precisa começar e terminar com uma fala do cliente.
  while (historico[0]?.role === "assistant") historico.shift();
  if (!historico.length || historico.at(-1)!.role !== "user") return erro(400, "Escreva uma mensagem para testar.");

  const kb = (atual.negocio.conhecimento as KnowledgeBase | null) ?? { ...emptyKnowledgeBase(), businessName: atual.negocio.nome };
  const system = instrucoesDaAssistente(kb, personaDoPedido(pedido?.persona));

  const stream = anthropic().beta.messages.stream(
    {
      model: MODELO,
      max_tokens: 2000,
      // Conversa de atendimento: respostas curtas e rápidas.
      output_config: { effort: "low" },
      // As instruções mudam pouco entre mensagens: ficam em cache.
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: historico,
      // Se o filtro de segurança recusar, a API tenta de novo no modelo indicado.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    },
    { signal: request.signal },
  );

  const encoder = new TextEncoder();
  const corpo = new ReadableStream<Uint8Array>({
    async start(controller) {
      let escreveu = false;
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
            escreveu = true;
            controller.enqueue(encoder.encode(ev.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" && !escreveu) {
          controller.enqueue(encoder.encode("Não consigo ajudar com isso por aqui. Posso chamar alguém da equipe para continuar?"));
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
      stream.abort();
    },
  });

  return new Response(corpo, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
