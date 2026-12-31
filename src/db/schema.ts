import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";
import type {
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
  // Sobra da época de dois planos; hoje há um só. Fica para a cobrança.
  plano: text("plano").notNull().default("essencial"),
  conhecimento: jsonb("conhecimento").$type<KnowledgeBase>(),
  persona: jsonb("persona").$type<BotPersona>(),
  integracoes: jsonb("integracoes").$type<Integrations>(),
  // ID do número na API do WhatsApp (Phone number ID). É por ele que uma
  // mensagem que chega encontra o seu negócio.
  whatsappNumeroId: text("whatsapp_numero_id").unique(),
  // Número ligado pelo próprio cliente (cadastro da Meta): a conta do WhatsApp
  // dele e o token que a Meta deu para este app usar só essa conta. O token vai
  // cifrado como o do Google. Sem token, usa o WHATSAPP_TOKEN do servidor.
  whatsappContaId: text("whatsapp_conta_id"),
  whatsappToken: text("whatsapp_token"),
  // O número continua no app WhatsApp Business do celular (coexistência).
  whatsappNoApp: boolean("whatsapp_no_app").notNull().default(false),
  // Google Agenda: o refresh token vai cifrado (src/lib/google/cifra.ts) e
  // nunca sai do servidor. A agenda é a principal da conta Google; guardamos o e-mail dela.
  googleToken: text("google_token"),
  googleAgenda: text("google_agenda"),
  // Assinatura (src/lib/assinatura.ts). A assistente só atende no WhatsApp
  // durante o teste grátis ou com a assinatura paga em dia.
  testeAte: timestamp("teste_ate", { withTimezone: true }),
  assinaturaAte: timestamp("assinatura_ate", { withTimezone: true }),
  // Contato deixado para liberar o teste. Um teste por WhatsApp.
  contatoEmail: text("contato_email"),
  contatoWhatsapp: text("contato_whatsapp").unique(),
  // Mensagens do chat de teste no dia, para contas sem teste nem assinatura.
  testesDia: text("testes_dia"),
  testesNoDia: integer("testes_no_dia").notNull().default(0),
  // Cobrança no Asaas (src/lib/pagamento/asaas.ts). O webhook acha o negócio pela assinatura.
  asaasClienteId: text("asaas_cliente_id"),
  asaasAssinaturaId: text("asaas_assinatura_id").unique(),
  criadoEm: criadoEm(),
  atualizadoEm: atualizadoEm(),
}).enableRLS();

// Conversas do WhatsApp: o webhook grava aqui; o painel lê.
export const conversas = pgTable(
  "conversas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    contatoNome: text("contato_nome").notNull(),
    telefone: text("telefone").notNull(),
    // Número do cliente como o WhatsApp manda (só dígitos, com país). Vazio nas de exemplo.
    waId: text("wa_id"),
    status: text("status").$type<ConversationStatus>().notNull().default("bot"),
    naoLidas: integer("nao_lidas").notNull().default(0),
    etiquetas: text("etiquetas").array().notNull().default([]),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index("conversas_negocio_idx").on(t.negocioId, t.atualizadoEm), index("conversas_wa_idx").on(t.negocioId, t.waId)],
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
    // ID da mensagem no WhatsApp: a Meta pode avisar a mesma mensagem mais de uma vez.
    externoId: text("externo_id"),
    enviadaEm: timestamp("enviada_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mensagens_conversa_idx").on(t.conversaId, t.enviadaEm), uniqueIndex("mensagens_externo_idx").on(t.externoId)],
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
    // Evento correspondente no Google Agenda, quando a conta está conectada.
    googleEventoId: text("google_evento_id"),
    // Quando o lembrete de véspera saiu pelo WhatsApp (src/lib/lembretes.ts).
    lembreteEnviadoEm: timestamp("lembrete_enviado_em", { withTimezone: true }),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index("agendamentos_negocio_idx").on(t.negocioId, t.inicio)],
).enableRLS();

// Contadores de tentativas (login, cadastro, esqueci a senha, chat de teste).
// Ficam no banco porque o site roda em vários servidores ao mesmo tempo, e um
// contador em memória não vê os outros. A chave é um hash: nada de e-mail ou
// IP guardado em texto.
export const limites = pgTable("limites", {
  chave: text("chave").primaryKey(),
  inicio: timestamp("inicio", { withTimezone: true }).notNull().defaultNow(),
  contagem: integer("contagem").notNull().default(0),
}).enableRLS();

// Aparelhos (navegador do computador ou do celular) que aceitaram receber
// avisos do painel: a assistente chamou a equipe, cliente esperando etc.
export const avisosPush = pgTable(
  "avisos_push",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    negocioId: uuid("negocio_id")
      .notNull()
      .references(() => negocios.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("avisos_push_negocio_idx").on(t.negocioId)],
).enableRLS();

// WhatsApps que já usaram o teste grátis, de contas que foram excluídas. Só o
// hash (HMAC) do número: serve para impedir um teste novo a cada conta nova,
// sem guardar o número de quem saiu.
export const testesUsados = pgTable("testes_usados", {
  hash: text("hash").primaryKey(),
  criadoEm: criadoEm(),
}).enableRLS();

// Navegadores onde a pessoa já confirmou o código do e-mail. Entrar com senha
// num navegador que não está aqui pede um código novo. Guardamos só o hash do
// valor do cookie, nunca o valor.
export const aparelhosConhecidos = pgTable(
  "aparelhos_conhecidos",
  {
    hash: text("hash").primaryKey(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    criadoEm: criadoEm(),
    usadoEm: timestamp("usado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("aparelhos_conhecidos_usuario_idx").on(t.usuarioId)],
).enableRLS();
