ALTER TABLE "conversas" ADD COLUMN "wa_id" text;--> statement-breakpoint
ALTER TABLE "mensagens" ADD COLUMN "externo_id" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "whatsapp_numero_id" text;--> statement-breakpoint
CREATE INDEX "conversas_wa_idx" ON "conversas" USING btree ("negocio_id","wa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mensagens_externo_idx" ON "mensagens" USING btree ("externo_id");--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_whatsapp_numero_id_unique" UNIQUE("whatsapp_numero_id");