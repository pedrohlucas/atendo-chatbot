import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
import type { Account, KnowledgeBase } from "../lib/types";

// Um negócio por conta, por enquanto. O dono é o usuário do Supabase Auth.
//
// RLS ligado e sem nenhuma política: pela API pública do Supabase (a chave
// que vai para o navegador) ninguém lê nem grava aqui. Só o servidor, que
// conecta direto no Postgres e sempre filtra pelo dono logado.
export const negocios = pgTable("negocios", {
  id: uuid("id").primaryKey().defaultRandom(),
  donoId: uuid("dono_id")
    .notNull()
    .unique()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  plano: text("plano").$type<Account["plan"]>().notNull().default("essencial"),
  // O que a pessoa preencheu no pré-cadastro da landing. Na etapa 2 vira a
  // base de conhecimento editada no painel.
  conhecimento: jsonb("conhecimento").$type<KnowledgeBase>(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
