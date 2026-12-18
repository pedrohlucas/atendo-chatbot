// Documentos que vêm do navegador têm um teto de tamanho, para ninguém encher
// o banco (nem a conta da IA, que lê a base inteira) por engano ou de propósito.
export function cabe(doc: unknown, maxBytes = 200_000) {
  try {
    return JSON.stringify(doc ?? null).length <= maxBytes;
  } catch {
    return false;
  }
}
