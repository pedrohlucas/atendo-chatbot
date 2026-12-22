import { timingSafeEqual } from "node:crypto";
import { enviarLembretes } from "@/lib/lembretes";

// Chamado pela Vercel todo dia (vercel.json > crons). A Vercel manda
// "Authorization: Bearer <CRON_SECRET>"; sem o segredo certo, nada acontece.
export const maxDuration = 60;

function autorizado(cabecalho: string | null) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || !cabecalho) return false;
  const a = Buffer.from(cabecalho);
  const b = Buffer.from(`Bearer ${segredo}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!autorizado(req.headers.get("authorization"))) return new Response("não autorizado", { status: 401 });
  const resumo = await enviarLembretes();
  console.log("[lembretes]", resumo);
  return Response.json(resumo);
}
