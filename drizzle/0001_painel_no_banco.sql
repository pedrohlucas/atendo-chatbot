CREATE TABLE "agendamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"cliente_nome" text NOT NULL,
	"telefone" text DEFAULT '' NOT NULL,
	"servico" text DEFAULT '' NOT NULL,
	"inicio" timestamp with time zone NOT NULL,
	"duracao_min" integer DEFAULT 30 NOT NULL,
	"status" text DEFAULT 'confirmado' NOT NULL,
	"origem" text DEFAULT 'manual' NOT NULL,
	"observacoes" text DEFAULT '' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "agendamentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "conversas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"contato_nome" text NOT NULL,
	"telefone" text NOT NULL,
	"status" text DEFAULT 'bot' NOT NULL,
	"nao_lidas" integer DEFAULT 0 NOT NULL,
	"etiquetas" text[] DEFAULT '{}' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "mensagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversa_id" uuid NOT NULL,
	"autor" text NOT NULL,
	"texto" text NOT NULL,
	"enviada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mensagens" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "persona" jsonb;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "integracoes" jsonb;--> statement-breakpoint
ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversas" ADD CONSTRAINT "conversas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_conversa_id_conversas_id_fk" FOREIGN KEY ("conversa_id") REFERENCES "public"."conversas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agendamentos_negocio_idx" ON "agendamentos" USING btree ("negocio_id","inicio");--> statement-breakpoint
CREATE INDEX "conversas_negocio_idx" ON "conversas" USING btree ("negocio_id","atualizado_em");--> statement-breakpoint
CREATE INDEX "mensagens_conversa_idx" ON "mensagens" USING btree ("conversa_id","enviada_em");