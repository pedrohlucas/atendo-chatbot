import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { negocios } from "@/db/schema";
import { buscarCobranca, fimDoPeriodo, webhookValido } from "@/lib/pagamento/asaas";

// Avisos do Asaas. Pagamento confirmado libera a assistente até o fim do mês
// pago; estorno corta na hora; assinatura apagada para de cobrar.
//
// O Asaas pode mandar o mesmo aviso mais de uma vez: tudo aqui pode repetir
// sem mudar o resultado. Responder rápido com 200 importa: depois de 15
// falhas seguidas, ele pausa a fila de avisos.

interface Aviso {
  event?: string;
  payment?: { id?: string; subscription?: string; externalReference?: string; dueDate?: string };
  subscription?: { id?: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function negocioDoPagamento(p: NonNullable<Aviso["payment"]>) {
  if (p.subscription) {
    const [n] = await db().select({ id: negocios.id }).from(negocios).where(eq(negocios.asaasAssinaturaId, p.subscription)).limit(1);
    if (n) return n.id;
  }
  return p.externalReference && UUID.test(p.externalReference) ? p.externalReference : null;
}

export async function POST(request: Request) {
  if (!webhookValido(request.headers.get("asaas-access-token"))) return new Response("token inválido", { status: 401 });
  const aviso = (await request.json().catch(() => null)) as Aviso | null;
  if (!aviso?.event) return new Response("ok");

  try {
    if ((aviso.event === "PAYMENT_CONFIRMED" || aviso.event === "PAYMENT_RECEIVED") && aviso.payment) {
      // Não confia no aviso: pergunta ao Asaas se a cobrança existe e está paga.
      // Mesmo que o token do webhook vaze, ninguém libera a assistente de graça.
      const cobranca = aviso.payment.id ? await buscarCobranca(aviso.payment.id) : null;
      if (!cobranca || !["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"].includes(cobranca.status ?? "")) {
        console.warn("[asaas] aviso de pagamento que o Asaas não confirma", aviso.payment.id);
        return new Response("ok");
      }
      const id = await negocioDoPagamento(cobranca);
      const ate = cobranca.dueDate ? fimDoPeriodo(cobranca.dueDate) : null;
      if (id && ate) {
        await db()
          .update(negocios)
          .set({ assinaturaAte: sql`greatest(coalesce(${negocios.assinaturaAte}, ${ate.toISOString()}::timestamptz), ${ate.toISOString()}::timestamptz)`, atualizadoEm: new Date() })
          .where(eq(negocios.id, id));
      } else console.warn("[asaas] pagamento sem negócio", aviso.event);
    } else if (aviso.event === "PAYMENT_REFUNDED" && aviso.payment) {
      const cobranca = aviso.payment.id ? await buscarCobranca(aviso.payment.id) : null;
      if (!cobranca || !(cobranca.status ?? "").startsWith("REFUND")) return new Response("ok");
      const id = await negocioDoPagamento(cobranca);
      if (id) await db().update(negocios).set({ assinaturaAte: new Date(), atualizadoEm: new Date() }).where(eq(negocios.id, id));
    } else if (aviso.event === "SUBSCRIPTION_DELETED" && aviso.subscription?.id) {
      await db().update(negocios).set({ asaasAssinaturaId: null, atualizadoEm: new Date() }).where(eq(negocios.asaasAssinaturaId, aviso.subscription.id));
    }
    return new Response("ok");
  } catch (e) {
    console.error("[asaas] webhook", aviso.event, e);
    return new Response("erro", { status: 500 });
  }
}
