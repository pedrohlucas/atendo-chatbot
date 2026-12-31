import "server-only";

import { randomInt } from "node:crypto";
import { VERSAO } from "./api";

// Cadastro Incorporado da Meta (Embedded Signup): o cliente entra com o
// Facebook dele numa janela da Meta, escolhe ou cria a conta do WhatsApp e
// confirma o número. O navegador recebe um código de uso único (vale 5
// minutos); aqui o servidor troca esse código por um token que só dá acesso
// à conta do WhatsApp daquele cliente, e termina de ligar o número.
//
// Variáveis: WHATSAPP_APP_ID (ID do app na Meta), WHATSAPP_APP_SECRET (já
// usada no webhook) e WHATSAPP_CONFIG_ID (a configuração do "Login do Facebook
// para Empresas", tipo Cadastro Incorporado).

const GRAPH = `https://graph.facebook.com/${VERSAO}`;

export const cadastroConfigurado = () =>
  Boolean(process.env.WHATSAPP_APP_ID && process.env.WHATSAPP_CONFIG_ID && process.env.WHATSAPP_APP_SECRET);

export const configDoCadastro = () => ({
  appId: process.env.WHATSAPP_APP_ID ?? "",
  configId: process.env.WHATSAPP_CONFIG_ID ?? "",
  versao: VERSAO,
});

export class ErroDaMeta extends Error {
  constructor(
    mensagem: string,
    readonly codigo?: number,
  ) {
    super(mensagem);
  }
}

async function graph<T>(caminho: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, ...resto } = init;
  const r = await fetch(`${GRAPH}/${caminho}`, {
    ...resto,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(resto.body ? { "content-type": "application/json" } : {}) },
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await r.json().catch(() => ({}))) as T & { error?: { message?: string; code?: number; error_user_msg?: string } };
  if (!r.ok || j.error) throw new ErroDaMeta(j.error?.error_user_msg || j.error?.message || `HTTP ${r.status}`, j.error?.code);
  return j;
}

// Código de uso único -> token da conta do cliente.
export async function trocarCodigo(codigo: string) {
  const q = new URLSearchParams({ client_id: process.env.WHATSAPP_APP_ID!, client_secret: process.env.WHATSAPP_APP_SECRET!, code: codigo });
  const j = await graph<{ access_token?: string }>(`oauth/access_token?${q}`);
  if (!j.access_token) throw new ErroDaMeta("A Meta não devolveu o token.");
  return j.access_token;
}

// Contas do WhatsApp que o cliente liberou para este app nesse token. É o que
// prova que ele é dono da conta: o ID que vem do navegador sozinho não basta.
// Lista vazia: o token não restringe por conta (vale para as do cliente).
export async function contasLiberadas(token: string): Promise<{ ids: string[]; tipo: string; escopos: string[] }> {
  const q = new URLSearchParams({ input_token: token, access_token: `${process.env.WHATSAPP_APP_ID}|${process.env.WHATSAPP_APP_SECRET}` });
  const j = await graph<{ data?: { app_id?: string; is_valid?: boolean; type?: string; scopes?: string[]; granular_scopes?: { scope: string; target_ids?: string[] }[] } }>(`debug_token?${q}`);
  if (!j.data?.is_valid || j.data.app_id !== process.env.WHATSAPP_APP_ID) throw new ErroDaMeta("Token inválido para este app.");
  const ids = j.data.granular_scopes?.filter((s) => s.scope.startsWith("whatsapp_business")).flatMap((s) => s.target_ids ?? []) ?? [];
  return { ids: [...new Set(ids)], tipo: j.data.type ?? "?", escopos: j.data.scopes ?? [] };
}

export interface NumeroDaConta {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  is_on_biz_app?: boolean;
  platform_type?: string;
}

export async function numerosDaConta(contaId: string, token: string) {
  const j = await graph<{ data?: NumeroDaConta[] }>(
    `${encodeURIComponent(contaId)}/phone_numbers?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type`,
    { token },
  );
  return j.data ?? [];
}

// Faz a Meta mandar as mensagens dessa conta para o nosso webhook.
export async function inscreverApp(contaId: string, token: string) {
  await graph(`${encodeURIComponent(contaId)}/subscribed_apps`, { method: "POST", token });
}

export async function desinscreverApp(contaId: string, token: string) {
  await graph(`${encodeURIComponent(contaId)}/subscribed_apps`, { method: "DELETE", token });
}

// Liga o número na API. Número que continua no app do celular (coexistência)
// já está registrado e pula esta etapa. O PIN vira a verificação em duas
// etapas do número; o cliente pode trocá-lo depois no WhatsApp Manager.
export async function registrarNumero(numeroId: string, token: string) {
  const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await graph(`${encodeURIComponent(numeroId)}/register`, {
    method: "POST",
    token,
    body: JSON.stringify({ messaging_product: "whatsapp", pin }),
  });
}
