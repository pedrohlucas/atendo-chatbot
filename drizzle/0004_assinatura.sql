ALTER TABLE "negocios" ADD COLUMN "teste_ate" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "assinatura_ate" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "contato_email" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "contato_whatsapp" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "testes_dia" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "testes_no_dia" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_contato_whatsapp_unique" UNIQUE("contato_whatsapp");