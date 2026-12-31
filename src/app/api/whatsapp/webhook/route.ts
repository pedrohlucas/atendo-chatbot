import { timingSafeEqual } from "node:crypto";
import { after, type NextRequest } from "next/server";
import { assinaturaValida } from "@/lib/whatsapp/api";
import { ecosDoAviso, falhasDoAviso, mensagensDoAviso, processarEco, processarMensagem, type AvisoDoWhatsapp } from "@/lib/whatsapp/receber";

// Endereço que a Meta chama quando chega mensagem no WhatsApp de um negócio.
// Cadastre no painel da Meta: https://SEU-SITE/api/whatsapp/webhook

// A assistente pode levar alguns segundos para responder.
export const maxDuration = 60;

// Verificação: ao cadastrar o endereço, a Meta confere a senha combinada.
export function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const senha = process.env.WHATSAPP_VERIFY_TOKEN;
  const recebida = Buffer.from(p.get("hub.verify_token") ?? "");
  const certa = Buffer.from(senha ?? "");
  if (senha && p.get("hub.mode") === "subscribe" && recebida.length === certa.length && timingSafeEqual(recebida, certa)) {
    return new Response(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Senha de verificação errada.", { status: 403 });
}

export async function POST(request: NextRequest) {
  const corpo = await request.text();
  if (!assinaturaValida(corpo, request.headers.get("x-hub-signature-256"))) {
    return new Response("Assinatura inválida.", { status: 401 });
  }
  let aviso: AvisoDoWhatsapp;
  try {
    aviso = JSON.parse(corpo) as AvisoDoWhatsapp;
  } catch {
    return new Response("JSON inválido.", { status: 400 });
  }
  // Mensagem que a Meta aceitou mas não conseguiu entregar: o motivo fica no log.
  for (const f of falhasDoAviso(aviso)) console.error("[whatsapp] entrega falhou", f.codigo, f.motivo, f.mensagem);

  // Responde 200 na hora (senão a Meta reenvia) e processa em seguida.
  const lista = mensagensDoAviso(aviso);
  const ecos = ecosDoAviso(aviso);
  if (lista.length || ecos.length) {
    after(async () => {
      for (const e of ecos) await processarEco(e).catch((err) => console.error("[whatsapp] eco", err));
      for (const m of lista) await processarMensagem(m).catch((e) => console.error("[whatsapp]", e));
    });
  }
  return new Response("ok", { status: 200 });
}
