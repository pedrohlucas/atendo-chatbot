import "server-only";

// Lembrete de véspera: todo dia de manhã, quem tem horário amanhã recebe uma
// mensagem no WhatsApp do negócio. Roda pelo cron da Vercel (vercel.json).
//
// O WhatsApp só deixa mandar texto livre para quem escreveu nas últimas 24
// horas. Para os outros, é preciso um modelo aprovado pela Meta, que é cobrado
// por mensagem: WHATSAPP_TEMPLATE_LEMBRETE é o nome dele. Sem o modelo, só
// recebem lembrete os clientes dentro das 24 horas.

import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { agendamentos, conversas, mensagens, negocios } from "@/db/schema";
import { atendendo, situacaoDaAssinatura } from "@/lib/assinatura";
import { FUSO, dataLocal, horaLocal, instante } from "@/lib/assistente/agenda";
import { enviarModelo, enviarTexto } from "@/lib/whatsapp/api";
import { formatarTelefone } from "@/lib/whatsapp/receber";

const JANELA_MS = 23 * 3600 * 1000; // uma hora de folga antes das 24 da Meta

// "+55 11 98888-7777" -> "5511988887777". Números brasileiros sem o 55 ganham o 55.
export function paraWhatsapp(telefone: string) {
  const d = telefone.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  return d.length >= 12 && d.length <= 15 ? d : null;
}

const diaDaSemana = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: FUSO, weekday: "long" });
const diaMes = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit" });

export interface Resumo {
  enviados: number;
  porModelo: number;
  pulados: number;
  falhas: number;
}

export async function enviarLembretes(agora = new Date()): Promise<Resumo> {
  const resumo: Resumo = { enviados: 0, porModelo: 0, pulados: 0, falhas: 0 };
  const modelo = process.env.WHATSAPP_TEMPLATE_LEMBRETE?.trim();

  // Amanhã, no fuso de Brasília.
  const hoje = dataLocal(agora);
  const amanha = dataLocal(new Date(instante(hoje, "12:00").getTime() + 864e5));
  const ini = instante(amanha, "00:00");
  const fim = new Date(ini.getTime() + 864e5);

  const lista = await db()
    .select({ a: agendamentos, n: { id: negocios.id, nome: negocios.nome, numeroId: negocios.whatsappNumeroId, testeAte: negocios.testeAte, assinaturaAte: negocios.assinaturaAte } })
    .from(agendamentos)
    .innerJoin(negocios, eq(negocios.id, agendamentos.negocioId))
    .where(
      and(
        gte(agendamentos.inicio, ini),
        lt(agendamentos.inicio, fim),
        inArray(agendamentos.status, ["confirmado", "pendente"]),
        isNull(agendamentos.lembreteEnviadoEm),
        isNotNull(negocios.whatsappNumeroId),
      ),
    )
    .orderBy(agendamentos.inicio)
    .limit(2000);

  for (const { a, n } of lista) {
    const para = paraWhatsapp(a.telefone);
    if (!para || !n.numeroId || !atendendo(situacaoDaAssinatura(n.testeAte, n.assinaturaAte))) {
      resumo.pulados++;
      continue;
    }

    // Conversa com esse cliente (a mais recente) e quando ele escreveu por último.
    const [conversa] = await db()
      .select({ id: conversas.id })
      .from(conversas)
      .where(and(eq(conversas.negocioId, n.id), eq(conversas.waId, para)))
      .orderBy(desc(conversas.atualizadoEm))
      .limit(1);
    const [ultima] = conversa
      ? await db()
          .select({ em: mensagens.enviadaEm })
          .from(mensagens)
          .where(and(eq(mensagens.conversaId, conversa.id), eq(mensagens.autor, "cliente")))
          .orderBy(desc(mensagens.enviadaEm))
          .limit(1)
      : [];
    const naJanela = !!ultima && agora.getTime() - ultima.em.getTime() < JANELA_MS;
    if (!naJanela && !modelo) {
      resumo.pulados++;
      continue;
    }

    // Reserva o lembrete antes de mandar: se o cron rodar duas vezes, sai um só.
    const [reservado] = await db()
      .update(agendamentos)
      .set({ lembreteEnviadoEm: agora })
      .where(and(eq(agendamentos.id, a.id), isNull(agendamentos.lembreteEnviadoEm)))
      .returning({ id: agendamentos.id });
    if (!reservado) continue;

    const nome = a.clienteNome.split(" ")[0] || a.clienteNome;
    const servico = a.servico || "atendimento";
    const dia = `amanhã, ${diaDaSemana(a.inicio)} (${diaMes(a.inicio)})`;
    const hora = horaLocal(a.inicio);
    const texto = `Olá, ${nome}! Passando para lembrar do seu horário de ${servico} em ${n.nome}, ${dia}, às ${hora}. Se precisar remarcar ou cancelar, é só responder esta mensagem.`;

    const envio = naJanela ? await enviarTexto(n.numeroId, para, texto) : await enviarModelo(n.numeroId, para, modelo!, [nome, servico, n.nome, dia, hora]);
    if (!envio.ok) {
      console.error("[lembretes] envio falhou", a.id, envio.erro);
      await db().update(agendamentos).set({ lembreteEnviadoEm: null }).where(eq(agendamentos.id, a.id));
      resumo.falhas++;
      continue;
    }
    resumo.enviados++;
    if (!naJanela) resumo.porModelo++;

    // O lembrete fica na conversa, para a equipe ver e a assistente ter o
    // contexto quando o cliente responder "quero remarcar".
    const conversaId =
      conversa?.id ??
      (
        await db()
          .insert(conversas)
          .values({ negocioId: n.id, contatoNome: a.clienteNome, telefone: formatarTelefone(para), waId: para, status: "bot" })
          .returning({ id: conversas.id })
      )[0].id;
    await db().insert(mensagens).values({ conversaId, autor: "bot", texto, externoId: envio.id }).onConflictDoNothing();
    await db().update(conversas).set({ atualizadoEm: sql`now()` }).where(eq(conversas.id, conversaId));
  }
  return resumo;
}
