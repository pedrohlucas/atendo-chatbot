// Nome do produto: troque aqui e o painel inteiro acompanha.
export const BRAND = {
  name: "Atenddo",
  tagline: "Atendimento automático para pequenos negócios",
  description:
    "Chatbot de WhatsApp para clínicas, escritórios e pequenos negócios: responde clientes, agenda horários e gera relatórios.",
};

// Um plano só, cobrado por mês dentro do painel.
export const PLANO = {
  preco: 47,
  itens: [
    "1 número de WhatsApp",
    "Assistente atendendo 24 horas",
    "Entende áudio do cliente",
    "Marca, remarca e cancela na agenda",
    "Lembrete automático na véspera",
    "Aviso no seu celular quando precisa de você",
    "Integração com Google Agenda",
    "Relatórios de atendimento",
  ],
};

// Quanto dá por dia (mês de 30 dias), já no formato "3,23".
export const precoPorDia = () => (PLANO.preco / 30).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// WhatsApp de vendas: só dígitos, com 55 e DDD (ex.: "5511999998888").
// Vazio: a landing não mostra o link de falar com a gente.
export const WHATSAPP_VENDAS = "5511918599641";
const MENSAGEM_VENDAS = `Olá! Vi o site da ${BRAND.name} e tenho uma dúvida antes de começar.`;
export const linkWhatsappVendas = () =>
  WHATSAPP_VENDAS ? `https://wa.me/${WHATSAPP_VENDAS}?text=${encodeURIComponent(MENSAGEM_VENDAS)}` : null;

// Contato que aparece nos Termos e na Política de Privacidade (pedidos sobre
// dados pessoais chegam aqui).
export const CONTATO_EMAIL = "atenddochat@gmail.com";
// Razão social e CNPJ, quando houver empresa aberta. Aparece no rodapé do site e
// nos Termos/Privacidade (a Meta confere isso na verificação da empresa).
// Exemplo: "Fulano de Tal 12345678000190, CNPJ 12.345.678/0001-90"
// Vazio: as páginas mostram só o nome do produto e o contato.
export const EMPRESA = "70.988.418 Pedro Henrique Lucas de Paula, CNPJ 70.988.418/0001-34";
