// Nome do produto: troque aqui e o painel inteiro acompanha.
export const BRAND = {
  name: "Atenddo",
  tagline: "Atendimento automático para pequenos negócios",
  description:
    "Chatbot de WhatsApp para clínicas, escritórios e pequenos negócios: responde clientes, agenda horários e gera relatórios.",
};

// Um plano só. O valor não aparece na landing (a pessoa consulta pelo
// WhatsApp); ele é cobrado na hora de assinar, dentro do painel.
export const PLANO = {
  preco: 97,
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

// WhatsApp de vendas: só dígitos, com 55 e DDD (ex.: "5511999998888").
// Enquanto estiver vazio, o botão da landing leva para o cadastro.
export const WHATSAPP_VENDAS = "";
const MENSAGEM_VENDAS = `Olá! Vi o site da ${BRAND.name} e quero saber o valor para o meu negócio.`;
export const linkWhatsappVendas = () =>
  WHATSAPP_VENDAS ? `https://wa.me/${WHATSAPP_VENDAS}?text=${encodeURIComponent(MENSAGEM_VENDAS)}` : null;

// Contato que aparece nos Termos e na Política de Privacidade (pedidos sobre
// dados pessoais chegam aqui).
export const CONTATO_EMAIL = "atenddochat@gmail.com";
// Razão social e CNPJ, quando houver empresa aberta. Vazio: as páginas legais
// mostram só o nome do produto e o contato.
export const EMPRESA = "";
