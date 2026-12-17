ALTER TABLE "negocios" ADD COLUMN "asaas_cliente_id" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "asaas_assinatura_id" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_asaas_assinatura_id_unique" UNIQUE("asaas_assinatura_id");