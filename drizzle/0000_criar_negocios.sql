CREATE TABLE "negocios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dono_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"plano" text DEFAULT 'essencial' NOT NULL,
	"conhecimento" jsonb,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "negocios_dono_id_unique" UNIQUE("dono_id")
);
--> statement-breakpoint
ALTER TABLE "negocios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_dono_id_users_id_fk" FOREIGN KEY ("dono_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;