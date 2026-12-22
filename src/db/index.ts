import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Conexão pelo "transaction pooler" do Supabase (porta 6543), que não aceita
// prepared statements. Em desenvolvimento, reaproveita a conexão entre os
// recarregamentos do Next para não abrir uma nova a cada edição.
const global = globalThis as unknown as { atenddoDb?: ReturnType<typeof criar> };

function criar() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada. Veja o .env.example.");
  return drizzle(postgres(url, { prepare: false }), { schema });
}

export function db() {
  global.atenddoDb ??= criar();
  return global.atenddoDb;
}
