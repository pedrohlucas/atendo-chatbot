import "server-only";

// O "cérebro" da assistente, usado pelo chat de teste e pelo WhatsApp: recebe
// a conversa, conversa com a IA, usa as ferramentas da agenda e devolve o
// texto da resposta aos pedaços, conforme ele é escrito.
//
// Com ANTHROPIC_API_KEY, usa o Claude. Sem ela e com GROQ_API_KEY, usa um
// modelo aberto pela Groq (gratuito, em src/lib/assistente/groq.ts).

import Anthropic from "@anthropic-ai/sdk";
import type { BotPersona, KnowledgeBase, MessageAuthor } from "@/lib/types";
import { agoraPorExtenso } from "./agenda";
import { executar, FERRAMENTAS, type ResultadoDaFerramenta } from "./ferramentas";
import { instrucoesDaAssistente } from "./prompt";
import { groqConfigurado, responderComGroq } from "./groq";

// Atendimento de WhatsApp é conversa curta: o Haiku (o Claude mais barato)
// dá conta. Para trocar, ATENDDO_MODELO=claude-sonnet-5-5 ou claude-opus-5-5.
const MODELO = process.env.ATENDDO_MODELO || "claude-haiku-5-5";
// O Haiku não tem o recurso de modelo reserva quando o filtro de segurança recusa.
const COM_RESERVA = !MODELO.startsWith("claude-haiku");
const MAX_MENSAGENS = 30;
const MAX_TEXTO = 1500;
const MAX_VOLTAS = 8; // idas e vindas com a agenda numa mesma resposta

const claudeConfigurado = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const iaConfigurada = () => claudeConfigurado() || groqConfigurado();

let cliente: Anthropic | null = null;
const anthropic = () => (cliente ??= new Anthropic());

export interface Pedido {
  negocioId: string;
  kb: KnowledgeBase;
  persona: BotPersona;
  historico: { autor: MessageAuthor; texto: string }[];
  /** Vai junto da última fala do cliente: canal, telefone conhecido etc. */
  contexto: string;
  signal?: AbortSignal;
  /** Passa a conversa para a equipe (no WhatsApp, a assistente para de responder). */
  chamarEquipe?: (motivo: string) => Promise<void>;
  /** WhatsApp: a agenda só mostra e mexe nos horários deste telefone. */
  telefoneDoCliente?: string;
}

export interface Resultado {
  mudouAgenda: boolean;
  chamouEquipe: boolean;
}

// Conversa do banco para o formato da API. Mensagens da equipe entram como
// falas do lado do negócio, marcadas, para a assistente saber o que já foi dito.
function paraMensagens(historico: Pedido["historico"], contexto: string): Anthropic.Beta.BetaMessageParam[] | null {
  const lista = historico
    .slice(-MAX_MENSAGENS)
    .map((m) => ({
      role: m.autor === "cliente" ? ("user" as const) : ("assistant" as const),
      content: (m.autor === "atendente" ? "[mensagem da equipe] " : "") + m.texto.slice(0, MAX_TEXTO),
    }))
    .filter((m) => m.content.trim());
  // A conversa precisa começar e terminar com uma fala do cliente.
  while (lista[0]?.role === "assistant") lista.shift();
  if (!lista.length || lista.at(-1)!.role !== "user") return null;
  const ultima = lista.pop()!;
  // A data e a hora mudam a cada mensagem: vão junto da última fala do cliente,
  // depois do trecho em cache (instruções e ferramentas), para não invalidá-lo.
  return [
    ...lista,
    {
      role: "user",
      content: [
        { type: "text", text: ultima.content },
        { type: "text", text: `<contexto>${agoraPorExtenso()} ${contexto}</contexto>` },
      ],
    },
  ];
}

export function responder(p: Pedido): AsyncGenerator<string, Resultado> {
  return claudeConfigurado() ? responderComClaude(p) : responderComGroq(p);
}

async function* responderComClaude(p: Pedido): AsyncGenerator<string, Resultado> {
  const resultado: Resultado = { mudouAgenda: false, chamouEquipe: false };
  const mensagens = paraMensagens(p.historico, p.contexto);
  if (!mensagens) return resultado;
  const system = instrucoesDaAssistente(p.kb, p.persona);
  let escreveu = false;

  // Laço das ferramentas: a assistente pode consultar e mexer na agenda
  // algumas vezes antes de responder.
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
        ...(COM_RESERVA ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal: p.signal },
    );
    let separou = !escreveu;
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
        // Texto de uma volta nova começa em parágrafo novo.
        if (!separou) {
          yield "\n\n";
          separou = true;
        }
        escreveu = true;
        yield ev.delta.text;
      }
    }
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") {
      if (!escreveu) yield "Não consigo ajudar com isso por aqui. Posso chamar alguém da equipe para continuar?";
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
      const r: ResultadoDaFerramenta = await executar(c.name, c.input, { negocioId: p.negocioId, kb: p.kb, chamarEquipe: p.chamarEquipe, telefoneDoCliente: p.telefoneDoCliente }).catch((e) => {
        console.error("[assistente] ferramenta", c.name, e);
        return { texto: "Não deu certo agora. Peça desculpas e diga que a equipe vai responder.", erro: true };
      });
      if (r.mudouAgenda) resultado.mudouAgenda = true;
      if (r.chamouEquipe) resultado.chamouEquipe = true;
      resultados.push({ type: "tool_result", tool_use_id: c.id, content: r.texto, ...(r.erro ? { is_error: true } : {}) });
    }
    mensagens.push({ role: "user", content: resultados });
  }
  return resultado;
}

/** Junta a resposta inteira (para canais que mandam a mensagem de uma vez, como o WhatsApp). */
export async function responderInteiro(p: Pedido): Promise<{ texto: string } & Resultado> {
  const gen = responder(p);
  let texto = "";
  for (;;) {
    const r = await gen.next();
    if (r.done) return { texto: texto.trim(), ...r.value };
    texto += r.value;
  }
}
