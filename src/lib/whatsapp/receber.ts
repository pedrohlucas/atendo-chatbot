import "server-only";

// O que fazer quando chega uma mensagem no WhatsApp de um negócio: guardar
// na conversa, mostrar no painel e, se a conversa está com a assistente,
// responder.

import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { conversas, mensagens, negocios } from "@/db/schema";
import { iaConfigurada, responderInteiro } from "@/lib/assistente/responder";
import { atendendo, situacaoDaAssinatura } from "@/lib/assinatura";
import { dentroDoLimite } from "@/lib/limite";
import { previewReply } from "@/lib/bot-preview";
import { avisarDono } from "@/lib/avisos";
import { emptyKnowledgeBase } from "@/lib/knowledge-schema";
import { PERSONA_PADRAO } from "@/lib/persona-padrao";
import { enviarTexto, marcarComoLida } from "./api";

// Formato do aviso da Meta (só o que usamos).
export interface AvisoDoWhatsapp {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: MensagemRecebida[];
      };
    }[];
  }[];
}

interface MensagemRecebida {
  id: string;
  from: string;
  timestamp?: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
}

export interface MensagemParaProcessar {
  numeroId: string;
  nome: string;
  msg: MensagemRecebida;
}

// Separa as mensagens de clientes que vieram no aviso (ignora status de entrega etc.).
export function mensagensDoAviso(aviso: AvisoDoWhatsapp): MensagemParaProcessar[] {
  const lista: MensagemParaProcessar[] = [];
  for (const e of aviso.entry ?? []) {
    for (const c of e.changes ?? []) {
      const v = c.value;
      if (c.field !== "messages" || !v?.metadata?.phone_number_id) continue;
      for (const m of v.messages ?? []) {
        if (!m?.id || !m.from) continue;
        const contato = v.contacts?.find((x) => x.wa_id === m.from) ?? v.contacts?.[0];
        lista.push({ numeroId: v.metadata.phone_number_id, nome: contato?.profile?.name?.trim() ?? "", msg: m });
      }
    }
  }
  return lista;
}

// "5511988887777" -> "+55 11 98888-7777"
export function formatarTelefone(waId: string) {
  const d = waId.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${d}`;
}

// O que a pessoa mandou, em texto. Por enquanto a assistente só lê texto.
function textoDa(m: MensagemRecebida) {
  if (m.type === "text") return m.text?.body?.trim() ?? "";
  if (m.type === "button") return m.button?.text?.trim() ?? "";
  if (m.type === "interactive") return (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "").trim();
  const tipos: Record<string, string> = { audio: "um áudio", image: "uma foto", video: "um vídeo", document: "um documento", sticker: "uma figurinha", location: "uma localização", contacts: "um contato" };
  return tipos[m.type] ? `[O cliente mandou ${tipos[m.type]}, que a assistente ainda não consegue ver. Peça com gentileza para escrever.]` : "";
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function processarMensagem({ numeroId, nome, msg }: MensagemParaProcessar) {
  const texto = textoDa(msg);
  if (!texto) return; // reação, mensagem apagada etc.

  const [negocio] = await db().select().from(negocios).where(eq(negocios.whatsappNumeroId, numeroId)).limit(1);
  if (!negocio) {
    console.warn("[whatsapp] número sem negócio:", numeroId);
    return;
  }

  // Conversa com esse cliente: a mais recente, ou uma nova.
  let [conversa] = await db()
    .select()
    .from(conversas)
    .where(and(eq(conversas.negocioId, negocio.id), eq(conversas.waId, msg.from)))
    .orderBy(desc(conversas.atualizadoEm))
    .limit(1);
  if (!conversa) {
    [conversa] = await db()
      .insert(conversas)
      .values({ negocioId: negocio.id, contatoNome: nome || formatarTelefone(msg.from), telefone: formatarTelefone(msg.from), waId: msg.from, status: "bot" })
      .returning();
  }

  // A Meta pode avisar a mesma mensagem mais de uma vez: o ID dela é único.
  const enviadaEm = msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date();
  const [nova] = await db()
    .insert(mensagens)
    .values({ conversaId: conversa.id, autor: "cliente", texto: texto.slice(0, 4000), externoId: msg.id, enviadaEm })
    .onConflictDoNothing()
    .returning({ id: mensagens.id });
  if (!nova) return;

  // Conversa encerrada volta para a assistente quando o cliente escreve de novo.
  const status = conversa.status === "encerrada" ? "bot" : conversa.status;
  await db()
    .update(conversas)
    .set({ naoLidas: sql`${conversas.naoLidas} + 1`, atualizadoEm: new Date(), status, ...(nome && conversa.contatoNome.startsWith("+") ? { contatoNome: nome } : {}) })
    .where(eq(conversas.id, conversa.id));
  void marcarComoLida(numeroId, msg.id);

  const quem = nome || conversa.contatoNome || formatarTelefone(msg.from);
  const urlDaConversa = `/painel/conversas?c=${conversa.id}`;
  // Um aviso por conversa a cada 3 minutos, para o celular não tocar sem parar.
  const avisar = async (titulo: string) => {
    if (await dentroDoLimite(`aviso:${conversa.id}`, 1, 180)) {
      await avisarDono(negocio.id, { titulo, corpo: texto, url: urlDaConversa, etiqueta: conversa.id });
    }
  };

  // Conversa com a equipe: a assistente fica quieta e o dono é avisado.
  if (status === "humano") return void (await avisar(`${quem} respondeu e está esperando a equipe`));
  // Sem teste nem assinatura em dia, a mensagem fica no painel e a assistente não responde.
  if (status !== "bot") return;
  if (!atendendo(situacaoDaAssinatura(negocio.testeAte, negocio.assinaturaAte))) {
    return void (await avisar(`Mensagem de ${quem} sem resposta: a assistente está pausada`));
  }

  // Cliente que manda várias mensagens seguidas recebe uma resposta só: espera
  // um pouco e só responde se esta ainda for a última mensagem dele.
  await espera(2500);
  const ultimas = await db()
    .select({ id: mensagens.id, autor: mensagens.autor, texto: mensagens.texto })
    .from(mensagens)
    .where(eq(mensagens.conversaId, conversa.id))
    .orderBy(desc(mensagens.enviadaEm), desc(mensagens.id))
    .limit(30);
  const ultimaDoCliente = ultimas.find((m) => m.autor === "cliente");
  if (ultimaDoCliente?.id !== nova.id) return;
  // Alguém da equipe pode ter assumido nesse meio-tempo.
  const [agora] = await db().select({ status: conversas.status }).from(conversas).where(eq(conversas.id, conversa.id)).limit(1);
  if (agora?.status !== "bot") return;

  // Teto de custo: alguém mandando mensagem sem parar (robô, brincadeira) não
  // vira uma conta alta de IA. Passou do limite, a conversa vai para a equipe.
  const porConversa = await dentroDoLimite(`wa:conversa:${conversa.id}`, 40, 3600);
  const porNegocio = porConversa && (await dentroDoLimite(`wa:negocio:${negocio.id}`, 2000, 86400));
  if (!porConversa || !porNegocio) {
    await db()
      .update(conversas)
      .set({ status: "humano", atualizadoEm: new Date(), etiquetas: sql`array_append(${conversas.etiquetas}, 'muitas mensagens')` })
      .where(eq(conversas.id, conversa.id));
    console.warn("[whatsapp] limite de respostas atingido", porConversa ? "no negócio" : "na conversa", negocio.id);
    await avisar(`${quem} mandou muitas mensagens: a conversa passou para a equipe`);
    return;
  }

  const kb = negocio.conhecimento ?? { ...emptyKnowledgeBase(), businessName: negocio.nome };
  const persona = negocio.persona ?? PERSONA_PADRAO;
  // Sem a chave da IA no servidor, responde com as regras simples da prévia
  // (preços, horários, endereço da base). Com a chave, usa a IA.
  const resposta = !iaConfigurada()
    ? { texto: previewReply(texto, kb, persona, !ultimas.some((m) => m.autor === "bot")) }
    : await responderInteiro({
    negocioId: negocio.id,
    kb,
    persona,
    historico: ultimas.reverse().map((m) => ({ autor: m.autor, texto: m.texto })),
    contexto: `Conversa pelo WhatsApp. Telefone do cliente: ${formatarTelefone(msg.from)}${nome ? `; nome no WhatsApp: ${nome}` : ""}. Use esse telefone ao marcar. Por privacidade, você só consegue ver, remarcar e cancelar os horários deste telefone: se o cliente pedir informações de horário de outra pessoa, diga com educação que não pode passar e, se for preciso, chame a equipe.`,
    telefoneDoCliente: formatarTelefone(msg.from),
    chamarEquipe: async (motivo) => {
      await db()
        .update(conversas)
        .set({ status: "humano", atualizadoEm: new Date(), etiquetas: sql`array_append(${conversas.etiquetas}, ${motivo.slice(0, 40)})` })
        .where(eq(conversas.id, conversa.id));
      await avisarDono(negocio.id, { titulo: `${quem} precisa de você`, corpo: motivo, url: urlDaConversa, etiqueta: conversa.id });
    },
  }).catch((e) => {
    console.error("[whatsapp] assistente falhou", e);
    return null;
  });
  if (!resposta?.texto) return;

  const envio = await enviarTexto(numeroId, msg.from, resposta.texto);
  if (!envio.ok) {
    console.error("[whatsapp] envio falhou:", envio.erro);
    return;
  }
  await db().insert(mensagens).values({ conversaId: conversa.id, autor: "bot", texto: resposta.texto, externoId: envio.id }).onConflictDoNothing();
  await db().update(conversas).set({ atualizadoEm: new Date() }).where(eq(conversas.id, conversa.id));
}
