import Anthropic from "@anthropic-ai/sdk";
import { meuNegocio } from "@/db/painel";
import { agoraPorExtenso } from "@/lib/assistente/agenda";
import { executar, FERRAMENTAS } from "@/lib/assistente/ferramentas";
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
const MAX_VOLTAS = 8; // idas e vindas com a agenda numa mesma resposta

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
  const negocioId = atual.negocio.id;
  const system = instrucoesDaAssistente(kb, personaDoPedido(pedido?.persona));

  // A data e a hora mudam a cada mensagem: vão junto da última fala do cliente,
  // depois do trecho em cache (instruções e ferramentas), para não invalidá-lo.
  const ultima = historico.at(-1)!;
  const mensagens: Anthropic.Beta.BetaMessageParam[] = [
    ...historico.slice(0, -1),
    {
      role: "user",
      content: [
        { type: "text", text: ultima.content as string },
        { type: "text", text: `<contexto>${agoraPorExtenso()} Esta é uma conversa de teste no painel: o telefone do cliente não é conhecido, peça se precisar.</contexto>` },
      ],
    },
  ];

  const encoder = new TextEncoder();
  let emAndamento: ReturnType<ReturnType<typeof anthropic>["beta"]["messages"]["stream"]> | null = null;

  const corpo = new ReadableStream<Uint8Array>({
    async start(controller) {
      const envia = (t: string) => controller.enqueue(encoder.encode(t));
      let escreveu = false;
      try {
        // Laço das ferramentas: a assistente pode consultar e mexer na agenda
        // algumas vezes antes de responder. O texto vai para a tela na hora.
        for (let volta = 0; volta < MAX_VOLTAS; volta++) {
          const stream = anthropic().beta.messages.stream(
            {
              model: MODELO,
              max_tokens: 4000,
              // Conversa de atendimento: respostas curtas e rápidas.
              output_config: { effort: "low" },
              tools: FERRAMENTAS,
              // Instruções e ferramentas mudam pouco entre mensagens: ficam em cache.
              system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
              messages: mensagens,
              // Se o filtro de segurança recusar, a API tenta de novo no modelo indicado.
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
            },
            { signal: request.signal },
          );
          emAndamento = stream;
          let separou = !escreveu;
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              // Texto de uma volta nova começa em parágrafo novo.
              if (!separou) {
                envia("\n\n");
                separou = true;
              }
              escreveu = true;
              envia(ev.delta.text);
            }
          }
          const msg = await stream.finalMessage();
          if (msg.stop_reason === "refusal") {
            if (!escreveu) envia("Não consigo ajudar com isso por aqui. Posso chamar alguém da equipe para continuar?");
            break;
          }
          if (msg.stop_reason === "pause_turn") {
            mensagens.push({ role: "assistant", content: msg.content });
            continue;
          }
          const chamadas = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          // Fim da resposta, ou entrada de ferramenta cortada pelo limite: não executa.
          if (!chamadas.length || msg.stop_reason === "max_tokens") break;

          mensagens.push({ role: "assistant", content: msg.content });
          const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          for (const c of chamadas) {
            const r = await executar(c.name, c.input, negocioId, kb).catch((e) => {
              console.error("[assistente] ferramenta", c.name, e);
              return { texto: "A agenda não respondeu agora. Peça desculpas e diga que a equipe vai confirmar.", erro: true };
            });
            resultados.push({ type: "tool_result", tool_use_id: c.id, content: r.texto, ...(r.erro ? { is_error: true } : {}) });
          }
          mensagens.push({ role: "user", content: resultados });
        }
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("[assistente]", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e);
          envia(escreveu ? "\n\n(A resposta foi interrompida.)" : "A assistente não respondeu agora. Tente de novo em instantes.");
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      emAndamento?.abort();
    },
  });

  return new Response(corpo, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
