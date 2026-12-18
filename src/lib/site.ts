import "server-only";

// Endereço oficial do site. Vai nos links dos e-mails (confirmar conta, nova
// senha) e no retorno do login com Google. Nunca vem do cabeçalho Host da
// requisição: um atacante poderia trocar o Host e fazer o e-mail de "esqueci
// a senha" da vítima apontar para o site dele.
export function siteUrl() {
  const fixo = process.env.NEXT_PUBLIC_SITE_URL;
  if (fixo) return fixo.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL; // atendo-chatbot.vercel.app
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

// Caminho interno seguro para depois do login. Barra invertida, "//" e
// endereços completos viram /painel: o link não pode mandar a pessoa para fora.
export function caminhoInterno(pedido: string | null, padrao = "/painel") {
  if (!pedido) return padrao;
  try {
    const u = new URL(pedido, "http://interno.invalid");
    if (u.origin !== "http://interno.invalid") return padrao;
    return `${u.pathname}${u.search}`;
  } catch {
    return padrao;
  }
}
