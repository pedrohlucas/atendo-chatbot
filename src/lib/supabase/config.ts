// Chaves públicas do Supabase. A "publishable key" pode ir para o navegador:
// quem protege os dados são as regras do banco (RLS) e o servidor.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

// Sem as chaves (ambiente novo, outra máquina), o site continua de pé: só o
// login fica indisponível e o painel de exemplo segue funcionando.
export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_KEY);

// Cookie do modo "clínica de exemplo", que não precisa de conta.
export const DEMO_COOKIE = "atenddo-demo";

// Plano escolhido na landing por quem cria a conta com o Google (vive 15 minutos).
export const PLANO_COOKIE = "atenddo-plano";
