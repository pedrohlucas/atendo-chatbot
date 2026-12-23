// Telefones: só regras, sem banco nem rede. Por isso dá para testar sozinho
// (src/lib/telefone.test.ts).

// Número como o WhatsApp manda ("5511988887777") -> como mostramos ("+55 11 98888-7777").
export function formatarTelefone(waId: string) {
  const d = waId.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+55 ${m[1]} ${m[2]}-${m[3]}` : `+${d}`;
}

// O contrário: telefone digitado na agenda -> número para a API do WhatsApp.
// Números brasileiros sem o 55 (DDD + número) ganham o 55. Inválido: null.
export function paraWhatsapp(telefone: string) {
  const d = telefone.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) return "55" + d;
  return d.length >= 12 && d.length <= 15 ? d : null;
}
