import "server-only";
import { cacheLife } from "next/cache";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigurado } from "./config";

// O botão "Continuar com Google" só aparece depois que o Google foi ligado no
// Supabase (Authentication > Sign In / Providers). A resposta fica em cache por
// alguns minutos, então ligar ou desligar lá aparece aqui logo em seguida.
export async function googleLigado(): Promise<boolean> {
  "use cache";
  cacheLife("minutes");
  if (!supabaseConfigurado) return false;
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    if (!r.ok) return false;
    const s = (await r.json()) as { external?: { google?: boolean } };
    return s.external?.google === true;
  } catch {
    return false;
  }
}
