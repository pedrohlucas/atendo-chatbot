import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { negocioDoUsuario } from "@/db/painel";
import { DEMO_COOKIE } from "@/lib/supabase/config";
import { supabaseServer } from "@/lib/supabase/server";
import { caminhoInterno } from "@/lib/site";
import { lembrarAparelho } from "@/lib/aparelho";

// Destino do link que o Supabase manda por e-mail (confirmar conta, trocar
// senha). Troca o código do link por uma sessão e segue para o painel.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  // Só caminhos deste site: evita usar o link para mandar a pessoa para fora
  // (inclusive truques como "/\\site-do-golpe.com", que o navegador lê como "//").
  const next = caminhoInterno(searchParams.get("next"));

  const supabase = await supabaseServer();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  if (!ok) return NextResponse.redirect(new URL("/login?erro=link", origin));

  // Conta nova pelo Google: o negócio nasce aqui.
  const { data } = await supabase.auth.getUser();
  if (data.user) await negocioDoUsuario(data.user).catch((e) => console.error("[callback]", e));
  // Link do e-mail ou Google já provam quem é: este navegador vira conhecido.
  if (data.user) await lembrarAparelho(data.user.id).catch((e) => console.error("[callback] aparelho", e));

  const resposta = NextResponse.redirect(new URL(next, origin));
  resposta.cookies.delete(DEMO_COOKIE);
  return resposta;
}
