import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { negocios } from "@/db/schema";
import { decifrar } from "@/lib/google/cifra";

// Conversa com a API do WhatsApp (Cloud API da Meta).
// WHATSAPP_TOKEN: token de acesso (no começo, o temporário do painel da Meta;
// para valer, o de um "usuário do sistema", que não expira).
// WHATSAPP_APP_SECRET: chave secreta do app, para conferir que o aviso veio da Meta.
// WHATSAPP_VERIFY_TOKEN: senha que você inventa e repete no painel da Meta.

export const VERSAO = process.env.WHATSAPP_API_VERSION || "v23.0";
const GRAPH = process.env.WHATSAPP_GRAPH_URL || `https://graph.facebook.com/${VERSAO}`; // a troca serve só para testes

export const whatsappConfigurado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_APP_SECRET);

// A Meta assina cada aviso com a chave secreta do app (cabeçalho X-Hub-Signature-256).
export function assinaturaValida(corpo: string, cabecalho: string | null) {
  const segredo = process.env.WHATSAPP_APP_SECRET;
  if (!segredo || !cabecalho?.startsWith("sha256=")) return false;
  const esperado = Buffer.from(createHmac("sha256", segredo).update(corpo, "utf8").digest("hex"));
  const recebido = Buffer.from(cabecalho.slice(7));
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido);
}

// Token para falar em nome de um número. Número ligado pelo próprio cliente
// usa o token da conta dele; os demais, o WHATSAPP_TOKEN do servidor.
// Guarda por 1 minuto para não ir ao banco a cada mensagem.
const tokens = new Map<string, { token: string | null; ate: number }>();
export const esquecerToken = (numeroId: string) => tokens.delete(numeroId);

async function tokenDo(numeroId: string): Promise<string | null> {
  const guardado = tokens.get(numeroId);
  if (guardado && guardado.ate > Date.now()) return guardado.token;
  let token = process.env.WHATSAPP_TOKEN || null;
  try {
    const [n] = await db().select({ t: negocios.whatsappToken }).from(negocios).where(eq(negocios.whatsappNumeroId, numeroId)).limit(1);
    if (n?.t) token = decifrar(n.t);
  } catch (e) {
    console.error("[whatsapp] token do número", numeroId, e);
  }
  tokens.set(numeroId, { token, ate: Date.now() + 60_000 });
  return token;
}

type Envio = { ok: true; id: string } | { ok: false; erro: string; codigo?: number };

async function chamar(numeroId: string, corpo: object): Promise<Envio> {
  const token = await tokenDo(numeroId);
  if (!token) return { ok: false, erro: "WhatsApp não configurado no servidor." };
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(numeroId)}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...corpo }),
    });
    const json = (await r.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string; code?: number } };
    if (!r.ok || !json.messages?.[0]) {
      return { ok: false, erro: json.error?.message ?? `HTTP ${r.status}`, codigo: json.error?.code };
    }
    return { ok: true, id: json.messages[0].id };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : "falha de rede" };
  }
}

export function enviarTexto(numeroId: string, para: string, texto: string) {
  // O WhatsApp aceita até 4096 caracteres por mensagem.
  return chamar(numeroId, { recipient_type: "individual", to: para, type: "text", text: { preview_url: false, body: texto.slice(0, 4096) } });
}

// Modelo aprovado pela Meta: o único jeito de escrever para quem não mandou
// mensagem nas últimas 24 horas. Cada parâmetro preenche um {{n}} do corpo.
export function enviarModelo(numeroId: string, para: string, nome: string, parametros: string[]) {
  return chamar(numeroId, {
    recipient_type: "individual",
    to: para,
    type: "template",
    template: { name: nome, language: { code: "pt_BR" }, components: [{ type: "body", parameters: parametros.map((text) => ({ type: "text", text })) }] },
  });
}

// Confere na Meta que o número existe e que este app tem acesso a ele.
// Devolve o telefone como a Meta mostra (ex.: "+55 11 91234-5678") ou null.
export async function dadosDoNumero(numeroId: string): Promise<{ telefone: string; nome: string } | null> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return null;
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(numeroId)}?fields=display_phone_number,verified_name`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return null;
    const j = (await r.json()) as { display_phone_number?: string; verified_name?: string };
    return j.display_phone_number ? { telefone: j.display_phone_number, nome: j.verified_name ?? "" } : null;
  } catch {
    return null;
  }
}

// Marca a mensagem do cliente como lida (os tiques azuis).
export async function marcarComoLida(numeroId: string, mensagemId: string) {
  await chamar(numeroId, { status: "read", message_id: mensagemId }).catch(() => undefined);
}

// Erro 131047: passou a janela de 24 horas desde a última mensagem do cliente.
// Fora dela, o WhatsApp só deixa mandar modelos aprovados.
export const foraDaJanela = (codigo?: number) => codigo === 131047;

// Áudio, foto etc. chegam só com um ID: primeiro se pede o endereço do arquivo,
// depois se baixa com o mesmo token. Arquivos acima de maxBytes são recusados.
export async function baixarMidia(numeroId: string, midiaId: string, maxBytes: number): Promise<{ dados: Blob; tipo: string } | null> {
  const token = await tokenDo(numeroId);
  if (!token) return null;
  const auth = { authorization: `Bearer ${token}` };
  try {
    const r = await fetch(`${GRAPH}/${encodeURIComponent(midiaId)}`, { headers: auth, signal: AbortSignal.timeout(10_000) });
    const info = (await r.json().catch(() => ({}))) as { url?: string; mime_type?: string; file_size?: number };
    if (!r.ok || !info.url || (info.file_size ?? 0) > maxBytes) return null;
    const arq = await fetch(info.url, { headers: auth, signal: AbortSignal.timeout(20_000) });
    if (!arq.ok) return null;
    const dados = await arq.blob();
    if (dados.size === 0 || dados.size > maxBytes) return null;
    return { dados, tipo: info.mime_type ?? dados.type };
  } catch {
    return null;
  }
}
