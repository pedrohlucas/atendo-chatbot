import "server-only";
import { createHash } from "node:crypto";
import { lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/db";
import { limites } from "@/db/schema";

// Conta tentativas numa janela de tempo. Devolve false quando passou do máximo.
// Uma operação só no banco, então vale para todos os servidores ao mesmo tempo.
export async function dentroDoLimite(chave: string, maximo: number, janelaSeg: number) {
  const k = createHash("sha256").update(chave).digest("base64url");
  const janela = sql`now() - make_interval(secs => ${janelaSeg})`;
  const [r] = await db()
    .insert(limites)
    .values({ chave: k, contagem: 1 })
    .onConflictDoUpdate({
      target: limites.chave,
      set: {
        contagem: sql`case when ${limites.inicio} < ${janela} then 1 else ${limites.contagem} + 1 end`,
        inicio: sql`case when ${limites.inicio} < ${janela} then now() else ${limites.inicio} end`,
      },
    })
    .returning({ contagem: limites.contagem });
  // De vez em quando, apaga contadores velhos.
  if (Math.random() < 0.01) void db().delete(limites).where(lt(limites.inicio, sql`now() - interval '2 days'`)).catch(() => {});
  return r.contagem <= maximo;
}

// IP de quem fez a requisição. Na Vercel, x-forwarded-for é preenchido pela
// própria Vercel (o visitante não consegue falsificar o primeiro valor).
export async function ipDoVisitante() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "sem-ip";
}
