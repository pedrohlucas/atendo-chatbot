// Situação da assinatura de um negócio. Vale no servidor e no painel.
//
// - sem-teste: conta nova. Configura tudo e usa o chat de teste (com limite
//   por dia), mas a assistente não responde no WhatsApp.
// - teste: 7 dias de teste grátis, liberados ao deixar e-mail e WhatsApp.
// - ativa: assinatura paga em dia.
// - vencida: o teste ou a assinatura acabou. Volta a ser como "sem-teste".

export type Situacao = "sem-teste" | "teste" | "ativa" | "vencida";

export interface Assinatura {
  situacao: Situacao;
  /** Até quando vale o teste ou a assinatura (ISO). */
  ate: string | null;
}

export const DIAS_DE_TESTE = 7;
// Chat de teste do painel para quem ainda não atende: a IA custa por mensagem.
export const TESTES_POR_DIA = 30;

export function situacaoDaAssinatura(testeAte: Date | null, assinaturaAte: Date | null, agora = new Date()): Assinatura {
  if (assinaturaAte && assinaturaAte > agora) return { situacao: "ativa", ate: assinaturaAte.toISOString() };
  if (testeAte && testeAte > agora) return { situacao: "teste", ate: testeAte.toISOString() };
  const ultima = [testeAte, assinaturaAte].filter((d): d is Date => !!d).sort((a, b) => b.getTime() - a.getTime())[0];
  return ultima ? { situacao: "vencida", ate: ultima.toISOString() } : { situacao: "sem-teste", ate: null };
}

export const atendendo = (a: Assinatura) => a.situacao === "teste" || a.situacao === "ativa";

// Celular brasileiro com DDD: devolve só os dígitos com 55, ou null.
export function whatsappValido(v: string) {
  let d = v.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return /^55\d{10,11}$/.test(d) ? d : null;
}
