import { defineConfig } from "drizzle-kit";

// Migrações do banco: `npm run db:gerar` cria o SQL a partir de src/db/schema.ts
// e `npm run db:migrar` aplica no Supabase. Usa a conexão direta (sem pooler).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  schemaFilter: ["public"],
  entities: { roles: { provider: "supabase" } },
  dbCredentials: { url: process.env.DATABASE_URL_DIRETA ?? process.env.DATABASE_URL ?? "" },
});
