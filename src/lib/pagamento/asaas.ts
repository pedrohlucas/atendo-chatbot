import "server-only";
import { timingSafeEqual } from "node:crypto";

// Cobrança mensal pelo Asaas: o cliente paga por Pix, boleto ou cartão na
// página de fatura do próprio Asaas, e o webhook avisa quando o dinheiro cai.
// Documentação: https://docs.asaas.com

// ASAAS_URL troca o endereço (para testes com um Asaas de mentira).
const BASE = () =>
  process.env.ASAAS_URL || (process.env.ASAAS_AMBIENTE === "producao" ? "https://api.asaas.com/v3" : "https://api-sandbox.asaas.com/v3");
const FUSO = "America/Sao_Paulo";

// A chave começa com "$aact_". No .env.local ela precisa ir como "\$aact_...":
// sem a barra, o Next.js lê o "$" como variável e a chave chega cortada.
// Na Vercel não tem .env.local: lá a chave vai sem a barra. Aceita os dois jeitos.
const chave = () => (process.env.ASAAS_API_KEY ?? "").replace(/^\\/, "");

export function asaasConfigurado() {
  const k = chave();
  if (!k) return false;
  if (!k.startsWith("$aact_")) {
    console.error('[asaas] ASAAS_API_KEY chegou cortada. No .env.local, escreva a chave com uma barra antes do $: ASAAS_API_KEY=\\$aact_...');
    return false;
  }
  return true;
}

export class ErroAsaas extends Error {
  constructor(
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

async function asaas<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${BASE()}${caminho}`, {
    method: metodo,
    headers: {
      access_token: chave(),
      "User-Agent": "Atenddo",
      ...(corpo ? { "Content-Type": "application/json" } : {}),
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const dados = (await r.json().catch(() => ({}))) as T & { errors?: { description?: string }[] };
  if (!r.ok) throw new ErroAsaas(r.status, dados.errors?.[0]?.description ?? `http ${r.status}`);
  return dados;
}

export async function criarCliente(c: { nome: string; cpfCnpj: string; email: string; celular: string | null; negocioId: string }) {
  const r = await asaas<{ id: string }>("POST", "/customers", {
    name: c.nome,
    cpfCnpj: c.cpfCnpj,
    email: c.email,
    ...(c.celular ? { mobilePhone: c.celular.replace(/^55/, "") } : {}),
    externalReference: c.negocioId,
  });
  return r.id;
}

// Assinatura mensal. O cliente escolhe Pix, boleto ou cartão na fatura.
export async function criarAssinatura(a: { cliente: string; valor: number; negocioId: string; descricao: string; primeiroVencimento: string }) {
  const r = await asaas<{ id: string }>("POST", "/subscriptions", {
    customer: a.cliente,
    billingType: "UNDEFINED",
    value: a.valor,
    nextDueDate: a.primeiroVencimento,
    cycle: "MONTHLY",
    description: a.descricao,
    externalReference: a.negocioId,
  });
  return r.id;
}

interface Cobranca {
  invoiceUrl?: string;
  dueDate?: string;
  status?: string;
}

// Link da fatura em aberto (a mais antiga), ou null se não houver.
export async function faturaEmAberto(assinaturaId: string): Promise<string | null> {
  for (const status of ["OVERDUE", "PENDING"]) {
    const r = await asaas<{ data?: Cobranca[] }>("GET", `/subscriptions/${encodeURIComponent(assinaturaId)}/payments?status=${status}`);
    const aberta = (r.data ?? []).filter((c) => c.invoiceUrl).sort((x, y) => (x.dueDate ?? "").localeCompare(y.dueDate ?? ""))[0];
    if (aberta?.invoiceUrl) return aberta.invoiceUrl;
  }
  return null;
}

// A cobrança como o Asaas tem agora. O webhook não confia só no aviso: confere aqui.
export async function buscarCobranca(id: string) {
  if (!/^[\w-]{1,64}$/.test(id)) return null;
  try {
    return await asaas<{ id: string; status?: string; subscription?: string; dueDate?: string; externalReference?: string }>("GET", `/payments/${id}`);
  } catch (e) {
    if (e instanceof ErroAsaas && e.status === 404) return null;
    throw e;
  }
}

// Encerra a cobrança. Faturas em aberto somem; as pagas continuam valendo.
export async function cancelarAssinatura(assinaturaId: string) {
  try {
    await asaas("DELETE", `/subscriptions/${encodeURIComponent(assinaturaId)}`);
  } catch (e) {
    if (!(e instanceof ErroAsaas && e.status === 404)) throw e;
  }
}

// O Asaas manda o token cadastrado no webhook no cabeçalho asaas-access-token.
export function webhookValido(token: string | null) {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN ?? "";
  if (!esperado || !token || token.length !== esperado.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(esperado));
}

export const hojeEmBrasilia = () => new Date().toLocaleDateString("en-CA", { timeZone: FUSO });

// Dias de folga depois do fim do mês pago: boleto leva até 3 dias úteis para cair.
export const FOLGA_DIAS = 3;

// Um pagamento com vencimento em "AAAA-MM-DD" libera até o mesmo dia do mês
// seguinte, mais a folga, no fim do dia em Brasília.
export function fimDoPeriodo(vencimento: string) {
  const [a, m, d] = vencimento.split("-").map(Number);
  const fim = new Date(Date.UTC(a, m, d + FOLGA_DIAS, 23, 59, 59) + 3 * 3600_000);
  return Number.isNaN(fim.getTime()) ? null : fim;
}
