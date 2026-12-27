// Chaves públicas do Supabase. A "publishable key" pode ir para o navegador:
// quem protege os dados são as regras do banco (RLS) e o servidor.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

// Sem as chaves (ambiente novo, outra máquina), o site continua de pé: só o
// login fica indisponível e o painel de exemplo segue funcionando.
export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_KEY);

// Cookies da sessão: só o servidor lê (httpOnly), então um script malicioso na
// página não consegue roubar a sessão. Dá para ser assim porque o navegador
// nunca fala direto com o Supabase: tudo passa pelo servidor.
export const COOKIE_SEGURO = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

// Cookie do modo "clínica de exemplo", que não precisa de conta.
export const DEMO_COOKIE = "atenddo-demo";

// Cookie que marca o navegador como "já confirmou o código do e-mail".
export const APARELHO_COOKIE = "atenddo-aparelho";
