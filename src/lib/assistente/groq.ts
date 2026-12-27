import "server-only";

// A assistente rodando num modelo aberto pela Groq (API no formato da OpenAI).
// É a opção gratuita: usada quando não há chave da Anthropic. Mesmas
// instruções e mesmas ferramentas da agenda.

import type { Pedido, Resultado } from "./responder";
import { agoraPorExtenso } from "./agenda";
import { executar, FERRAMENTAS } from "./ferramentas";
import { instrucoesDaAssistente } from "./prompt";

const URL_GROQ = process.env.GROQ_URL || "https://api.groq.com/openai/v1"; // a troca serve só para testes
const MODELO = process.env.GROQ_MODELO || "openai/gpt-oss-120b";
const MAX_MENSAGENS = 30;
const MAX_TEXTO = 1500;
const MAX_VOLTAS = 6;

export const groqConfigurado = () => Boolean(process.env.GROQ_API_KEY);

type Chamada = { id: string; type: "function"; function: { name: string; arguments: string } };
type Mensagem =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: Chamada[] }
  | { role: "tool"; tool_call_id: string; content: string };

const ferramentas = FERRAMENTAS.map((t) => ({
  type: "function" as const,
  function: { name: t.name, description: t.description, parameters: t.input_schema },
}));

function paraMensagens(p: Pedido): Mensagem[] | null {
  const lista = p.historico
    .slice(-MAX_MENSAGENS)
    .map((m) => ({
      role: m.autor === "cliente" ? ("user" as const) : ("assistant" as const),
      content: (m.autor === "atendente" ? "[mensagem da equipe] " : "") + m.texto.slice(0, MAX_TEXTO),
    }))
    .filter((m) => m.content.trim());
  while (lista[0]?.role === "assistant") lista.shift();
  if (!lista.length || lista.at(-1)!.role !== "user") return null;
  const ultima = lista.pop()!;
  return [
    { role: "system", content: instrucoesDaAssistente(p.kb, p.persona) },
    ...lista,
    { role: "user", content: `${ultima.content}\n\n<contexto>${agoraPorExtenso()} ${p.contexto}</contexto>` },
  ];
}

async function chamar(mensagens: Mensagem[], signal?: AbortSignal) {
  const r = await fetch(`${URL_GROQ}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODELO,
      messages: mensagens,
      tools: ferramentas,
      tool_choice: "auto",
      temperature: 0.4,
      max_completion_tokens: 2048,
    }),
    signal: signal ?? AbortSignal.timeout(45_000),
  });
  if (!r.ok) throw new Error(`Groq ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const dados = (await r.json()) as { choices?: { finish_reason?: string; message?: { content?: string | null; tool_calls?: Chamada[] } }[] };
  return dados.choices?.[0] ?? {};
}

export async function* responderComGroq(p: Pedido): AsyncGenerator<string, Resultado> {
  const resultado: Resultado = { mudouAgenda: false, chamouEquipe: false };
  const mensagens = paraMensagens(p);
  if (!mensagens) return resultado;
  let escreveu = false;

  for (let volta = 0; volta < MAX_VOLTAS; volta++) {
    const escolha = await chamar(mensagens, p.signal);
    const texto = escolha.message?.content?.trim() ?? "";
    const chamadas = escolha.message?.tool_calls ?? [];
    if (texto) {
      yield (escreveu ? "\n\n" : "") + texto;
      escreveu = true;
    }
    if (!chamadas.length) break;

    mensagens.push({ role: "assistant", content: texto || null, tool_calls: chamadas });
    for (const c of chamadas) {
      let entrada: unknown = null;
      try {
        entrada = JSON.parse(c.function.arguments || "{}");
      } catch {
        // entrada inválida: a ferramenta responde com erro e o modelo tenta de novo
      }
      const r = await executar(c.function.name, entrada, { negocioId: p.negocioId, kb: p.kb, chamarEquipe: p.chamarEquipe, telefoneDoCliente: p.telefoneDoCliente }).catch((e) => {
        console.error("[assistente] ferramenta", c.function.name, e);
        return { texto: "Não deu certo agora. Peça desculpas e diga que a equipe vai responder.", erro: true, mudouAgenda: false, chamouEquipe: false };
      });
      if (r.mudouAgenda) resultado.mudouAgenda = true;
      if (r.chamouEquipe) resultado.chamouEquipe = true;
      mensagens.push({ role: "tool", tool_call_id: c.id, content: r.texto });
    }
  }
  return resultado;
}
