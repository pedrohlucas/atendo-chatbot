import "server-only";
import { eq } from "drizzle-orm";
import webpush from "web-push";
import { db } from "@/db";
import { avisosPush } from "@/db/schema";
import { siteUrl } from "@/lib/site";

// Avisos para o dono no celular ou no computador (notificações do navegador).
// Grátis e chegam mesmo com o painel fechado. Falhar aqui nunca atrapalha o
// atendimento: o erro só vai para o log.

export const avisosConfigurados = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

let pronto = false;
function configurar() {
  if (pronto) return;
  // Quem manda os avisos: um e-mail ou o endereço https do site (o serviço de
  // avisos da Apple recusa endereço http, como o localhost).
  const site = siteUrl();
  const admin = (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim();
  webpush.setVapidDetails(site.startsWith("https://") ? site : admin ? `mailto:${admin}` : "https://atendo-chatbot.vercel.app", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  pronto = true;
}

export interface Aviso {
  titulo: string;
  corpo: string;
  /** Página do painel que abre ao tocar no aviso. */
  url: string;
  /** Avisos com a mesma etiqueta se substituem em vez de empilhar. */
  etiqueta?: string;
}

export async function avisarDono(negocioId: string, aviso: Aviso) {
  if (!avisosConfigurados()) return;
  try {
    configurar();
    const aparelhos = await db().select().from(avisosPush).where(eq(avisosPush.negocioId, negocioId));
    await Promise.all(
      aparelhos.map(async (a) => {
        try {
          await webpush.sendNotification(
            { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
            JSON.stringify({ ...aviso, corpo: aviso.corpo.slice(0, 180) }),
            { TTL: 60 * 60 * 12, urgency: "high" },
          );
        } catch (e) {
          // 404/410: o aparelho desistiu dos avisos (ou o navegador foi apagado).
          const status = (e as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await db().delete(avisosPush).where(eq(avisosPush.id, a.id));
          else console.error("[avisos] envio", status, (e as Error).message);
        }
      }),
    );
  } catch (e) {
    console.error("[avisos]", e);
  }
}
