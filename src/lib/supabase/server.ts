import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_SEGURO, SUPABASE_KEY, SUPABASE_URL } from "./config";

// Um cliente por requisição: ele lê e grava a sessão nos cookies.
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, { ...options, ...COOKIE_SEGURO }));
        } catch {
          // Chamado durante a renderização, onde não dá para gravar cookies.
          // Tudo bem: o proxy renova a sessão na próxima requisição.
        }
      },
    },
  });
}
