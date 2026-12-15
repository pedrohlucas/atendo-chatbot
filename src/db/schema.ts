import { index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
import type {
  Account,
  AppointmentStatus,
  BotPersona,
  ConversationStatus,
  Integrations,
  KnowledgeBase,
  MessageAuthor,
} from "../lib/types";

// Todas as tabelas: RLS ligado e sem nenhuma política. Pela API pública do
// Supabase (a chave que vai para o navegador) ninguém lê nem grava nada. Só o
// servidor, que conecta direto no Postgres e sempre filtra pelo negócio de
// quem está logado.

const criadoEm = () => timestamp("criado_em", { withTimezone: true }).notNull().defaultNow();
const atualizadoEm = () => timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow();

// Um negócio por conta, por enquanto. O dono é o usuário do Supabase Auth.
// A base de conhecimento, o jeito de falar e as conexões são documentos que
// o painel edita inteiros, então ficam em JSON junto do negócio.
export const negocios = pgTable("negocios", {
  id: uuid("id").primaryKey().defaultRandom(),
  donoId: uuid("dono_id")
    .notNull()
    .unique()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  plano: text("plano").$type<Account["plan"]>().notNull().default("essencial"),
  conhecimento: jsonb("conhecimento").$type<KnowledgeBase>(),
  persona: jsonb("persona").$type<BotPersona>(),
  integracoes: jsonb("integracoes").$type<Integrations>(),
  criadoEm: criadoEm(),
  atualizadoEm: atualizadoEm(),
}).enableRLS();

// Conversas do WhatsApp. Na etapa do WhatsApp, o motor grava aqui; o painel lê.
export const conversas = pgTable(
  "conversas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    contatoNome: text("contato_nome").notNull(),
    telefone: text("telefone").notNull(),
    status: text("status").$type<ConversationStatus>().notNull().default("bot"),
    naoLidas: integer("nao_lidas").notNull().default(0),
    etiquetas: text("etiquetas").array().notNull().default([]),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index("conversas_negocio_idx").on(t.negocioId, t.atualizadoEm)],
).enableRLS();

export const mensagens = pgTable(
  "mensagens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversaId: uuid("conversa_id")
      .notNull()
      .references(() => conversas.id, { onDelete: "cascade" }),
    autor: text("autor").$type<MessageAuthor>().notNull(),
    texto: text("texto").notNull(),
    enviadaEm: timestamp("enviada_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mensagens_conversa_idx").on(t.conversaId, t.enviadaEm)],
).enableRLS();

export const agendamentos = pgTable(
  "agendamentos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    clienteNome: text("cliente_nome").notNull(),
    telefone: text("telefone").notNull().default(""),
    servico: text("servico").notNull().default(""),
    inicio: timestamp("inicio", { withTimezone: true }).notNull(),
    duracaoMin: integer("duracao_min").notNull().default(30),
    status: text("status").$type<AppointmentStatus>().notNull().default("confirmado"),
    origem: text("origem").$type<"bot" | "manual">().notNull().default("manual"),
    observacoes: text("observacoes").notNull().default(""),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index("agendamentos_negocio_idx").on(t.negocioId, t.inicio)],
).enableRLS();
