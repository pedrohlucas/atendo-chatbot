import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { meuNegocio } from "@/db/painel";
import { ESTADO_COOKIE, concluirConexao } from "@/lib/google/agenda";

// Volta da tela de permissão do Google. Grava o acesso no negócio de quem
// está logado e devolve a pessoa para Conexões com o resultado.

const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const voltar = (resultado: string) => {
    const r = NextResponse.redirect(new URL(`/painel/conexoes?google=${resultado}`, origin));
    r.cookies.delete({ name: ESTADO_COOKIE, path: "/api/google" });
    return r;
  };

  if (searchParams.get("error")) return voltar("negado");
  const code = searchParams.get("code");
  const estado = searchParams.get("state") ?? "";
  const esperado = request.cookies.get(ESTADO_COOKIE)?.value ?? "";
  if (!code || !esperado || !igual(estado, esperado)) return voltar("erro");

  const atual = await meuNegocio();
  if (!atual) return NextResponse.redirect(new URL("/login", origin));

  try {
    return voltar(await concluirConexao(atual.negocio.id, code, `${origin}/api/google/callback`));
  } catch (e) {
    console.error("[google] callback", e);
    return voltar("erro");
  }
}
