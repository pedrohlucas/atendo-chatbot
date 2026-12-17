// Nome do produto: troque aqui e o painel inteiro acompanha.
export const BRAND = {
  name: "Atenddo",
  tagline: "Atendimento automático para pequenos negócios",
  description:
    "Chatbot de WhatsApp para clínicas, escritórios e pequenos negócios: responde clientes, agenda horários e gera relatórios.",
};

// Um plano só. O valor não aparece no site: a pessoa consulta pelo WhatsApp.
export const PLANO = {
  itens: [
    "1 número de WhatsApp",
    "Assistente atendendo 24 horas",
    "Marca, remarca e cancela na agenda",
    "Integração com Google Agenda",
    "Relatórios de atendimento",
  ],
};

// WhatsApp de vendas: só dígitos, com 55 e DDD (ex.: "5511999998888").
// Enquanto estiver vazio, o botão da landing leva para o cadastro.
export const WHATSAPP_VENDAS = "";
const MENSAGEM_VENDAS = `Olá! Vi o site da ${BRAND.name} e quero saber o valor para o meu negócio.`;
export const linkWhatsappVendas = () =>
  WHATSAPP_VENDAS ? `https://wa.me/${WHATSAPP_VENDAS}?text=${encodeURIComponent(MENSAGEM_VENDAS)}` : null;
