CREATE TABLE "testes_usados" (
	"hash" text PRIMARY KEY NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "testes_usados" ENABLE ROW LEVEL SECURITY;