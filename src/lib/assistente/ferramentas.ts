import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import type { KnowledgeBase } from "@/lib/types";
import { cancelarHorario, horariosDoCliente, horariosLivres, marcarHorario, remarcarHorario } from "./agenda";

// O que a assistente pode fazer na agenda. Os textos das descrições são lidos
// pela IA: dizem quando usar cada ferramenta, não só o que ela faz.

const texto = (descricao: string) => ({ type: "string" as const, description: descricao });
const objeto = (props: Record<string, { type: "string"; description: string }>) => ({
  type: "object" as const,
  properties: props,
  required: Object.keys(props),
  additionalProperties: false,
});

const DATA = texto("Data no formato AAAA-MM-DD.");
const HORA = texto("Hora no formato HH:MM (24 horas).");

export const FERRAMENTAS: Anthropic.Tool[] = [
  {
    name: "horarios_livres",
    description:
      "Lista os horários livres de um dia para um serviço. Use antes de oferecer qualquer horário ao cliente: nunca ofereça um horário que não veio daqui.",
    input_schema: objeto({ data: DATA, servico: texto("Nome do serviço, como está na lista de serviços.") }),
  },
  {
    name: "marcar_horario",
    description:
      "Marca um horário na agenda. Use só depois que o cliente escolheu um horário que veio de horarios_livres e você já tem o nome dele. A resposta diz se marcou ou por que não marcou.",
    input_schema: objeto({
      nome: texto("Nome do cliente."),
      telefone: texto("Telefone do cliente, ou texto vazio se não souber."),
      servico: texto("Nome do serviço."),
      data: DATA,
      hora: HORA,
      observacoes: texto("Algo que o cliente pediu para anotar, ou texto vazio."),
    }),
  },
  {
    name: "horarios_do_cliente",
    description: "Mostra os próximos horários marcados de um cliente, com o código de cada um. Use antes de remarcar ou cancelar.",
    input_schema: objeto({ telefone_ou_nome: texto("Telefone (de preferência) ou nome completo do cliente.") }),
  },
  {
    name: "remarcar_horario",
    description: "Muda um horário já marcado para outro dia ou hora. Confira antes com horarios_livres que o novo horário está livre.",
    input_schema: objeto({ codigo: texto("Código do horário, que veio de horarios_do_cliente."), data: DATA, hora: HORA }),
  },
  {
    name: "chamar_equipe",
    description:
      "Passa a conversa para uma pessoa da equipe. Use quando a regra de passar para a equipe se aplicar, quando o cliente pedir uma pessoa, ou quando não souber resolver. Depois disso, avise o cliente que alguém da equipe vai continuar e não responda mais nada.",
    input_schema: objeto({ motivo: texto("Em poucas palavras, por que a equipe precisa entrar.") }),
  },
  {
    name: "cancelar_horario",
    description: "Cancela um horário marcado. Use só quando o cliente pedir para cancelar e confirmar qual horário.",
    input_schema: objeto({ codigo: texto("Código do horário, que veio de horarios_do_cliente.") }),
  },
].map((t) => ({ ...t, strict: true, eager_input_streaming: true }));

// Confere que a entrada tem exatamente os campos de texto esperados. Com a
// entrada chegando aos pedaços, a API não valida mais: quem valida é aqui.
function campos<K extends string>(input: unknown, nomes: readonly K[]): Record<K, string> | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  for (const n of nomes) if (typeof o[n] !== "string") return null;
  return o as Record<K, string>;
}

export interface ResultadoDaFerramenta {
  texto: string;
  erro?: boolean;
  mudouAgenda?: boolean;
  chamouEquipe?: boolean;
}

export interface Contexto {
  negocioId: string;
  kb: KnowledgeBase;
  chamarEquipe?: (motivo: string) => Promise<void>;
  /**
   * Telefone de quem está conversando (WhatsApp). Com ele, a assistente só vê,
   * remarca e cancela os horários desse telefone, diga o cliente o que disser:
   * ninguém consegue ver ou cancelar o horário de outra pessoa pela conversa.
   * Sem ele (chat de teste do dono), vale qualquer cliente.
   */
  telefoneDoCliente?: string;
}

export async function executar(
  nome: string,
  input: unknown,
  { negocioId, kb, chamarEquipe, telefoneDoCliente }: Contexto,
): Promise<ResultadoDaFerramenta> {
  const invalido = { texto: "Entrada inválida para a ferramenta. Confira os campos e tente de novo.", erro: true };
  switch (nome) {
    case "horarios_livres": {
      const c = campos(input, ["data", "servico"] as const);
      return c ? { texto: await horariosLivres(negocioId, kb, c.data, c.servico) } : invalido;
    }
    case "marcar_horario": {
      const c = campos(input, ["nome", "telefone", "servico", "data", "hora", "observacoes"] as const);
      if (!c) return invalido;
      // No WhatsApp, o horário fica no telefone de quem pediu, para ele poder remarcar depois.
      const r = await marcarHorario(negocioId, kb, telefoneDoCliente ? { ...c, telefone: telefoneDoCliente } : c);
      return { texto: r, mudouAgenda: r.startsWith("Marcado") };
    }
    case "horarios_do_cliente": {
      const c = campos(input, ["telefone_ou_nome"] as const);
      if (!c) return invalido;
      return { texto: await horariosDoCliente(negocioId, telefoneDoCliente ?? c.telefone_ou_nome) };
    }
    case "remarcar_horario": {
      const c = campos(input, ["codigo", "data", "hora"] as const);
      if (!c) return invalido;
      const r = await remarcarHorario(negocioId, kb, c, new Date(), telefoneDoCliente);
      return { texto: r, mudouAgenda: r.startsWith("Remarcado") };
    }
    case "cancelar_horario": {
      const c = campos(input, ["codigo"] as const);
      if (!c) return invalido;
      const r = await cancelarHorario(negocioId, c.codigo, telefoneDoCliente);
      return { texto: r, mudouAgenda: r.startsWith("Cancelado") };
    }
    case "chamar_equipe": {
      const c = campos(input, ["motivo"] as const);
      if (!c) return invalido;
      if (chamarEquipe) await chamarEquipe(c.motivo.slice(0, 200));
      return { texto: chamarEquipe ? "Equipe chamada. Avise o cliente, com as suas palavras e no seu tom, que alguém da equipe vai continuar a conversa." : "Conversa de teste: no WhatsApp, a equipe seria chamada agora.", chamouEquipe: true };
    }
    default:
      return { texto: `Ferramenta desconhecida: ${nome}.`, erro: true };
  }
}
