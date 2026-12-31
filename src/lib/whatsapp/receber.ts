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
import { MAX_AUDIO_BYTES, transcrever, transcricaoConfigurada } from "@/lib/transcricao";
import { formatarTelefone } from "@/lib/telefone";
import { baixarMidia, enviarTexto, marcarComoLida } from "./api";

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
        statuses?: StatusDeEntrega[];
        // Coexistência: o que o dono mandou pelo app WhatsApp Business do celular.
        message_echoes?: (MensagemRecebida & { to?: string })[];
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
  audio?: { id?: string; mime_type?: string };
}

// A Meta avisa o que aconteceu com cada mensagem enviada: entregue, lida ou
// falhou (com o motivo). "Aceita" pela API não quer dizer "entregue".
interface StatusDeEntrega {
  id?: string;
  status?: string;
  recipient_id?: string;
  errors?: { code?: number; title?: string; message?: string; error_data?: { details?: string } }[];
}

// Mensagens que a Meta não conseguiu entregar, com o motivo (vai para o log).
export function falhasDoAviso(aviso: AvisoDoWhatsapp) {
  const falhas: { mensagem: string; codigo?: number; motivo: string }[] = [];
  for (const e of aviso.entry ?? [])
    for (const c of e.changes ?? [])
      for (const s of c.value?.statuses ?? [])
        if (s.status === "failed")
          for (const er of s.errors?.length ? s.errors : [{}])
            falhas.push({ mensagem: s.id ?? "", codigo: er.code, motivo: [er.title, er.message, er.error_data?.details].filter(Boolean).join(" | ") });
  return falhas;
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


// Coexistência: mensagens que o dono mandou pelo app do celular (campo
// smb_message_echoes). Vão para a conversa como fala da equipe.
export interface EcoParaProcessar {
  numeroId: string;
  msg: MensagemRecebida & { to: string };
}

export function ecosDoAviso(aviso: AvisoDoWhatsapp): EcoParaProcessar[] {
  const lista: EcoParaProcessar[] = [];
  for (const e of aviso.entry ?? [])
    for (const c of e.changes ?? []) {
      const v = c.value;
      if (c.field !== "smb_message_echoes" || !v?.metadata?.phone_number_id) continue;
      for (const m of v.message_echoes ?? []) if (m?.id && m.to) lista.push({ numeroId: v.metadata.phone_number_id, msg: { ...m, to: m.to } });
    }
  return lista;
}

// O dono respondeu pelo celular: a mensagem aparece no painel e a assistente
// sai da conversa, para os dois não responderem ao mesmo tempo. Para devolver
// a conversa à assistente, é no painel.
export async function processarEco({ numeroId, msg }: EcoParaProcessar) {
  const texto =
    msg.type === "text" ? (msg.text?.body?.trim() ?? "") : msg.type === "audio" ? `${MARCA_AUDIO}[áudio enviado pelo celular]` : `[${msg.type} enviado pelo celular]`;
  if (!texto) return;
  const [negocio] = await db().select({ id: negocios.id }).from(negocios).where(eq(negocios.whatsappNumeroId, numeroId)).limit(1);
  if (!negocio) return;
  let [conversa] = await db()
    .select({ id: conversas.id })
    .from(conversas)
    .where(and(eq(conversas.negocioId, negocio.id), eq(conversas.waId, msg.to)))
    .orderBy(desc(conversas.atualizadoEm))
    .limit(1);
  if (!conversa) {
    [conversa] = await db()
      .insert(conversas)
      .values({ negocioId: negocio.id, contatoNome: formatarTelefone(msg.to), telefone: formatarTelefone(msg.to), waId: msg.to, status: "humano" })
      .returning({ id: conversas.id });
  }
  const enviadaEm = msg.timestamp ? new Date(Number(msg.timestamp) * 1000) : new Date();
  const [nova] = await db()
    .insert(mensagens)
    .values({ conversaId: conversa.id, autor: "atendente", texto: texto.slice(0, 4000), externoId: msg.id, enviadaEm })
    .onConflictDoNothing()
    .returning({ id: mensagens.id });
  if (!nova) return;
  await db().update(conversas).set({ status: "humano", atualizadoEm: new Date() }).where(eq(conversas.id, conversa.id));
}

// Áudios aparecem no painel com este começo, para a equipe saber que foi falado.
export const MARCA_AUDIO = "🎤 ";

// O que a pessoa mandou, em texto. Áudio vira texto quando a transcrição está
// ligada; foto, vídeo etc. a assistente ainda não vê.
async function textoDa(numeroId: string, m: MensagemRecebida) {
  if (m.type === "audio" && m.audio?.id && transcricaoConfigurada()) {
    const arquivo = await baixarMidia(numeroId, m.audio.id, MAX_AUDIO_BYTES);
    const falado = arquivo && (await transcrever(arquivo.dados, arquivo.tipo || m.audio.mime_type || ""));
    if (falado) return MARCA_AUDIO + falado;
    return "[O cliente mandou um áudio que não deu para entender. Peça com gentileza para repetir ou escrever.]";
  }
  if (m.type === "text") return m.text?.body?.trim() ?? "";
  if (m.type === "button") return m.button?.text?.trim() ?? "";
  if (m.type === "interactive") return (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? "").trim();
  const tipos: Record<string, string> = { audio: "um áudio", image: "uma foto", video: "um vídeo", document: "um documento", sticker: "uma figurinha", location: "uma localização", contacts: "um contato" };
  return tipos[m.type] ? `[O cliente mandou ${tipos[m.type]}, que a assistente ainda não consegue ver. Peça com gentileza para escrever.]` : "";
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function processarMensagem({ numeroId, nome, msg }: MensagemParaProcessar) {
  // A Meta pode repetir o aviso: áudio já guardado não é transcrito de novo.
  if (msg.type === "audio") {
    const [ja] = await db().select({ id: mensagens.id }).from(mensagens).where(eq(mensagens.externoId, msg.id)).limit(1);
    if (ja) return;
  }
  const texto = await textoDa(numeroId, msg);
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
    // A IA caiu ou passou do limite: o cliente não fica sem resposta. Vai a
    // resposta das regras simples (preços, horários, endereço da base).
    console.error("[whatsapp] assistente falhou, usando a resposta simples", e);
    return { texto: previewReply(texto, kb, persona, !ultimas.some((m) => m.autor === "bot")) };
  });
  if (!resposta?.texto) return;

  const envio = await enviarTexto(numeroId, msg.from, resposta.texto);
  if (!envio.ok) {
    console.error("[whatsapp] envio falhou:", envio.erro);
    return;
  }
  // Horário do servidor, e sempre depois da mensagem do cliente: o relógio da
  // Meta e o do banco podem diferir alguns segundos e inverter a ordem na tela.
  const respondidaEm = new Date(Math.max(Date.now(), enviadaEm.getTime() + 1000));
  await db().insert(mensagens).values({ conversaId: conversa.id, autor: "bot", texto: resposta.texto, externoId: envio.id, enviadaEm: respondidaEm }).onConflictDoNothing();
  await db().update(conversas).set({ atualizadoEm: new Date() }).where(eq(conversas.id, conversa.id));
}
