import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

// Destino do link que o Supabase manda por e-mail (confirmar conta, trocar
// senha). Troca o código do link por uma sessão e segue para o painel.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const pedido = searchParams.get("next") ?? "/painel";
  // Só caminhos deste site: evita usar o link para mandar a pessoa para fora.
  const next = pedido.startsWith("/") && !pedido.startsWith("//") ? pedido : "/painel";

  const supabase = await supabaseServer();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;

  return NextResponse.redirect(new URL(ok ? next : "/login?erro=link", origin));
}
