import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { db } from "@/db";
import { aparelhosConhecidos } from "@/db/schema";
import { APARELHO_COOKIE, COOKIE_SEGURO } from "@/lib/supabase/config";

// Segunda etapa do login: quem entra com senha num navegador novo precisa
// confirmar um código enviado por e-mail. Depois disso, o navegador ganha um
// cookie e passa a ser "conhecido" para aquela conta.
//
// A checagem vale para toda requisição (não só na tela de login): a chave
// pública do Supabase permite entrar com senha direto na API dele, então uma
// sessão de senha sem cookie de aparelho conhecido é tratada como não logada.

const hash = (valor: string) => createHash("sha256").update(valor).digest("base64url");

// O navegador atual já confirmou o código para esta conta?
export async function aparelhoConhecido(usuarioId: string) {
  const valor = (await cookies()).get(APARELHO_COOKIE)?.value;
  if (!valor || valor.length > 100) return false;
  const [linha] = await db()
    .update(aparelhosConhecidos)
    .set({ usadoEm: new Date() })
    .where(and(eq(aparelhosConhecidos.hash, hash(valor)), eq(aparelhosConhecidos.usuarioId, usuarioId)))
    .returning({ hash: aparelhosConhecidos.hash });
  return Boolean(linha);
}

// Marca este navegador como conhecido (depois do código, do link do e-mail ou do Google).
export async function lembrarAparelho(usuarioId: string) {
  const store = await cookies();
  const atual = store.get(APARELHO_COOKIE)?.value;
  // Reaproveita o cookie se ele já existe (várias contas no mesmo navegador).
  const valor = atual && atual.length <= 100 ? atual : randomBytes(32).toString("base64url");
  await db().insert(aparelhosConhecidos).values({ hash: hash(valor), usuarioId }).onConflictDoNothing();
  store.set(APARELHO_COOKIE, valor, { ...COOKIE_SEGURO, maxAge: 60 * 60 * 24 * 400 });
}

// Como a pessoa provou quem é nesta sessão (vem no token do Supabase).
export async function metodosDaSessao(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getClaims();
  const amr = (data?.claims as { amr?: { method?: string }[] } | undefined)?.amr ?? [];
  return amr.map((m) => m.method ?? "");
}

// Sessão completa: entrou pelo Google, por código ou link de e-mail, ou com
// senha num navegador conhecido.
export async function sessaoCompleta(supabase: SupabaseClient, user: User) {
  const metodos = await metodosDaSessao(supabase);
  if (metodos.some((m) => m && m !== "password")) return true;
  return aparelhoConhecido(user.id);
}
