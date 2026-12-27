CREATE TABLE "aparelhos_conhecidos" (
	"hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"usado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "aparelhos_conhecidos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "aparelhos_conhecidos" ADD CONSTRAINT "aparelhos_conhecidos_usuario_id_users_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "aparelhos_conhecidos_usuario_idx" ON "aparelhos_conhecidos" USING btree ("usuario_id");