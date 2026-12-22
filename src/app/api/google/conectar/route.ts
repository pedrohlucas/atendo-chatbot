import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { meuNegocio } from "@/db/painel";
import { ESTADO_COOKIE, enderecoDeAutorizacao, googleAgendaConfigurado } from "@/lib/google/agenda";

// Botão "Conectar Google Agenda" do painel: manda a pessoa para a tela de
// permissão do Google. O estado aleatório no cookie confere, na volta, que
// foi ela mesma quem começou.

export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  if (!(await meuNegocio())) return NextResponse.redirect(new URL("/login", origin));
  if (!googleAgendaConfigurado()) {
    console.warn("[google] faltam GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ou ATENDDO_CHAVE no ambiente");
    return NextResponse.redirect(new URL("/painel/conexoes?google=sem-config", origin));
  }

  const estado = randomBytes(24).toString("base64url");
  const resposta = NextResponse.redirect(enderecoDeAutorizacao(`${origin}/api/google/callback`, estado));
  resposta.cookies.set(ESTADO_COOKIE, estado, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: "/api/google",
    maxAge: 600,
  });
  return resposta;
}
