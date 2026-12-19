import { sql } from "drizzle-orm";
import { db } from "@/db";
import { meuNegocio } from "@/db/painel";

// "Mudou alguma coisa?" O painel pergunta isto a cada poucos segundos. A
// resposta é um carimbo pequeno (horário da última mudança e contagens); só
// quando ele muda o painel baixa tudo de novo. Assim, mensagem nova aparece
// sem ninguém recarregar a página, sem pesar no banco.
export async function GET() {
  const atual = await meuNegocio().catch(() => null);
  if (!atual) return new Response(null, { status: 401 });
  const id = atual.negocio.id;
  const [r] = (await db().execute(sql`
    select
      (select coalesce(max(atualizado_em)::text, '') || ':' || count(*) from conversas where negocio_id = ${id}) as c,
      (select coalesce(max(atualizado_em)::text, '') || ':' || count(*) from agendamentos where negocio_id = ${id}) as a,
      (select atualizado_em::text from negocios where id = ${id}) as n
  `)) as unknown as { c: string; a: string; n: string }[];
  return Response.json({ carimbo: `${r.c}|${r.a}|${r.n}` }, { headers: { "Cache-Control": "no-store" } });
}
