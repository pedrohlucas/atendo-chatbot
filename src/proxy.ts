import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { APARELHO_COOKIE, COOKIE_SEGURO, DEMO_COOKIE, SUPABASE_KEY, SUPABASE_URL, supabaseConfigurado } from "@/lib/supabase/config";

// Renova a sessão do Supabase a cada requisição do painel e manda para o login
// quem não está logado. É só a checagem otimista: quem decide o acesso aos
// dados de verdade são as ações do servidor, que conferem o usuário de novo.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseConfigurado) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, { ...options, ...COOKIE_SEGURO }));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  // Entrou só com senha e o navegador não tem o cookie de aparelho conhecido:
  // ainda falta o código do e-mail. (A conferência de verdade, no banco, fica
  // nas ações do servidor.)
  const amr = (data?.claims as { amr?: { method?: string }[] } | undefined)?.amr ?? [];
  const soSenha = amr.length > 0 && amr.every((m) => m.method === "password");
  const logado = Boolean(data?.claims) && !(soSenha && !request.cookies.has(APARELHO_COOKIE));
  const demo = request.cookies.has(DEMO_COOKIE);

  // Já logado: "Entrar" e "Criar conta" levam direto para o painel.
  const caminho = request.nextUrl.pathname;
  if (logado && (caminho === "/login" || caminho === "/cadastro") && !request.nextUrl.searchParams.has("erro")) {
    const url = request.nextUrl.clone();
    url.pathname = "/painel";
    url.search = "";
    // Leva junto os cookies da sessão que o Supabase acabou de renovar.
    const ir = NextResponse.redirect(url);
    response.cookies.getAll().forEach((k) => ir.cookies.set(k));
    return ir;
  }

  if (!logado && !demo && request.nextUrl.pathname.startsWith("/painel")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/painel/:path*", "/login", "/cadastro", "/esqueci", "/nova-senha", "/auth/:path*", "/admin"],
};
