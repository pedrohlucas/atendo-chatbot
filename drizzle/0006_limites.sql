CREATE TABLE "limites" (
	"chave" text PRIMARY KEY NOT NULL,
	"inicio" timestamp with time zone DEFAULT now() NOT NULL,
	"contagem" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "limites" ENABLE ROW LEVEL SECURITY;