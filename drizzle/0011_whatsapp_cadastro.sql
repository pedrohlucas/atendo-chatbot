ALTER TABLE "negocios" ADD COLUMN "whatsapp_conta_id" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "whatsapp_token" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "whatsapp_no_app" boolean DEFAULT false NOT NULL;