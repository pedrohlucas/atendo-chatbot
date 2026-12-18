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
  /** Há uma assinatura no Asaas (cobrando todo mês). */
  cobranca?: boolean;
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

// CPF (11 dígitos) ou CNPJ (14), conferindo os dígitos verificadores.
export function cpfCnpjValido(v: string) {
  const d = v.replace(/\D/g, "");
  if (/^(\d)\1+$/.test(d)) return null;
  const dv = (base: string, pesos: number[]) => {
    const r = base.split("").reduce((s, n, i) => s + Number(n) * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  if (d.length === 11) {
    const p = (n: number) => Array.from({ length: n }, (_, i) => n + 1 - i);
    return dv(d.slice(0, 9), p(9)) === Number(d[9]) && dv(d.slice(0, 10), p(10)) === Number(d[10]) ? d : null;
  }
  if (d.length === 14) {
    const p1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    return dv(d.slice(0, 12), p1) === Number(d[12]) && dv(d.slice(0, 13), [6, ...p1]) === Number(d[13]) ? d : null;
  }
  return null;
}
