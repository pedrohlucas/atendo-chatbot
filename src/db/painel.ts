import "server-only";
import { asc, desc, eq, inArray } from "drizzle-orm";
import type { User } from "@supabase/supabase-js";
import { db } from "@/db";
import { agendamentos, conversas, mensagens, negocios } from "@/db/schema";
import { supabaseServer } from "@/lib/supabase/server";
import { sessaoCompleta } from "@/lib/aparelho";
import { situacaoDaAssinatura, type Assinatura } from "@/lib/assinatura";
import type { Appointment, BotPersona, Conversation, Integrations, KnowledgeBase } from "@/lib/types";

// Tudo o que o painel mostra de uma conta, lido do banco de uma vez.
export interface DadosPainel {
  knowledge: KnowledgeBase | null; // null: ainda não preencheu nada
  persona: BotPersona | null;
  integrations: Integrations | null;
  assinatura: Assinatura;
  conversations: Conversation[];
  appointments: Appointment[];
}

type Negocio = typeof negocios.$inferSelect;

// Quem está logado, com a sessão completa (senha em navegador novo só vale
// depois do código do e-mail).
export async function usuarioLogado(): Promise<User | null> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !(await sessaoCompleta(supabase, data.user))) return null;
  return data.user;
}

// Negócio de quem está logado. Toda ação do painel começa por aqui: sem
// sessão válida, nada é lido nem gravado.
export async function meuNegocio(): Promise<{ user: User; negocio: Negocio } | null> {
  const user = await usuarioLogado();
  if (!user) return null;
  const negocio = await negocioDoUsuario(user);
  return { user, negocio };
}

// Lê o negócio do usuário; se faltar (conta criada pelo Google ou fora do
// site), cria.
export async function negocioDoUsuario(user: User): Promise<Negocio> {
  const [atual] = await db().select().from(negocios).where(eq(negocios.donoId, user.id)).limit(1);
  if (atual) return atual;
  const meta = user.user_metadata as { businessName?: string };
  await db()
    .insert(negocios)
    .values({ donoId: user.id, nome: meta.businessName || "Meu negócio" })
    .onConflictDoNothing();
  const [criado] = await db().select().from(negocios).where(eq(negocios.donoId, user.id)).limit(1);
  return criado;
}

export async function dadosDoPainel(negocio: Negocio): Promise<DadosPainel> {
  const [convs, agenda] = await Promise.all([
    db().select().from(conversas).where(eq(conversas.negocioId, negocio.id)).orderBy(desc(conversas.atualizadoEm)).limit(200),
    db().select().from(agendamentos).where(eq(agendamentos.negocioId, negocio.id)).orderBy(asc(agendamentos.inicio)),
  ]);
  const msgs = convs.length
    ? await db()
        .select()
        .from(mensagens)
        .where(
          inArray(
            mensagens.conversaId,
            convs.map((c) => c.id),
          ),
        )
        .orderBy(asc(mensagens.enviadaEm))
    : [];

  return {
    knowledge: negocio.conhecimento ?? null,
    persona: negocio.persona ?? null,
    assinatura: { ...situacaoDaAssinatura(negocio.testeAte, negocio.assinaturaAte), cobranca: Boolean(negocio.asaasAssinaturaId) },
    // O Google vem das colunas do token, não do JSON: o navegador não liga nem desliga sozinho.
    integrations: {
      whatsapp: negocio.integracoes?.whatsapp ?? { connected: false, number: null },
      googleCalendar: { connected: Boolean(negocio.googleToken), email: negocio.googleAgenda },
    },
    conversations: convs.map((c) => ({
      id: c.id,
      contactName: c.contatoNome,
      phone: c.telefone,
      status: c.status,
      unread: c.naoLidas,
      tags: c.etiquetas,
      messages: msgs
        .filter((m) => m.conversaId === c.id)
        .map((m) => ({ id: m.id, from: m.autor, text: m.texto, at: m.enviadaEm.toISOString() })),
    })),
    appointments: agenda.map((a) => ({
      id: a.id,
      clientName: a.clienteNome,
      phone: a.telefone,
      serviceName: a.servico,
      start: a.inicio.toISOString(),
      durationMin: a.duracaoMin,
      status: a.status,
      source: a.origem,
      notes: a.observacoes,
    })),
  };
}
