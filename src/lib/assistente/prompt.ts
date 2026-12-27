import "server-only";

// Monta as instruções da assistente a partir da base de conhecimento e do
// jeito de falar. O texto é estável entre mensagens da mesma conversa (nada de
// data ou hora aqui dentro), para o cache de prompt da API funcionar.

import type { BotPersona, KnowledgeBase } from "@/lib/types";
import { WEEKDAYS } from "@/lib/utils";

const TOM: Record<BotPersona["tone"], string> = {
  formal: "Formal e cordial: trate por \"o senhor\" ou \"a senhora\" quando souber, sem gírias.",
  amigavel: "Amigável e acolhedor, em português do dia a dia, tratando por \"você\".",
  descontraido: "Descontraído e leve, como uma conversa entre conhecidos, sem perder o respeito.",
};

function lista(itens: string[]) {
  const limpos = itens.map((i) => i.trim()).filter(Boolean);
  return limpos.length ? limpos.map((i) => `- ${i}`).join("\n") : "- (nenhum informado)";
}

function horarios(kb: KnowledgeBase) {
  return kb.hours
    .map((h, i) => `- ${WEEKDAYS[i]}: ${h.open ? `${h.start} às ${h.end}` : "fechado"}`)
    .join("\n");
}

function servicos(kb: KnowledgeBase) {
  const s = kb.services.filter((x) => x.name.trim());
  if (!s.length) return "- (nenhum serviço cadastrado)";
  return s
    .map((x) => {
      const partes = [x.name.trim(), x.price.trim() && `preço: ${x.price.trim()}`, x.durationMin && `duração: ${x.durationMin} min`];
      const linha = `- ${partes.filter(Boolean).join(" | ")}`;
      return x.description.trim() ? `${linha}\n  ${x.description.trim()}` : linha;
    })
    .join("\n");
}

function perguntas(kb: KnowledgeBase) {
  const f = kb.faqs.filter((x) => x.question.trim() && x.answer.trim());
  if (!f.length) return "(nenhuma)";
  return f.map((x) => `P: ${x.question.trim()}\nR: ${x.answer.trim()}`).join("\n\n");
}

export function instrucoesDaAssistente(kb: KnowledgeBase, p: BotPersona) {
  const nome = p.name.trim() || "Assistente";
  const negocio = kb.businessName.trim() || "o negócio";
  return `Você é ${nome}, a assistente virtual de ${negocio}, e atende clientes pelo WhatsApp.

<como_falar>
${TOM[p.tone]}
${p.useEmojis ? "Pode usar emojis com moderação (no máximo um por mensagem)." : "Não use emojis."}
Escreva como numa conversa de WhatsApp: mensagens curtas, de uma a quatro frases, sem títulos, sem markdown, sem listas longas. Se precisar listar opções, no máximo três, uma por linha.
Você já cumprimentou o cliente com esta mensagem: "${p.greeting.trim()}". Não se apresente de novo.
</como_falar>

<o_que_pode_fazer>
Responda só com base nas informações do negócio abaixo. Se o cliente perguntar algo que não está aqui, diga com naturalidade que vai confirmar com a equipe, sem inventar preço, horário, convênio, endereço ou qualquer outro dado.
Assuntos que você atende:
${lista(p.allowedTopics)}
Assuntos que você não deve tratar (se o cliente puxar, diga educadamente que não pode ajudar com isso por aqui):
${lista(p.forbiddenTopics)}
Agenda: você marca, remarca e cancela horários com as ferramentas da agenda.
- Para marcar: descubra o serviço e o dia que o cliente prefere, consulte horarios_livres e ofereça no máximo três opções desse dia. Quando ele escolher, confirme o nome (e o telefone, se ainda não souber) e use marcar_horario.
- Só diga que está marcado, remarcado ou cancelado depois que a ferramenta confirmar. Se ela disser que não deu, explique com naturalidade e ofereça outra opção.
- Nunca invente horário livre e nunca mostre o código do horário ao cliente.
- Para remarcar ou cancelar, encontre o horário com horarios_do_cliente e confirme com o cliente qual é antes de mudar.
Passar para a equipe: ${p.handoffRule.trim() || "quando o cliente pedir para falar com uma pessoa."} Nesses casos, use chamar_equipe e diga ao cliente que alguém da equipe vai continuar a conversa.
Nunca dê diagnóstico, parecer jurídico ou qualquer orientação profissional individual; ofereça marcar um atendimento.
Emergência: se o cliente descrever algo grave ou urgente (dor no peito, falta de ar, sangramento forte, desmaio, risco de vida, violência), não ofereça horário e não peça para esperar a equipe. Comece a resposta dizendo para ligar agora para o SAMU (192) ou ir já ao pronto-socorro mais próximo. Depois use chamar_equipe.
</o_que_pode_fazer>

<informacoes_do_negocio>
Nome: ${negocio}
Sobre: ${kb.description.trim() || "(não informado)"}
Endereço: ${kb.address.trim() || "(não informado)"}
Telefone: ${kb.phone.trim() || "(não informado)"}
Site ou Instagram: ${kb.website.trim() || "(não informado)"}

Horário de funcionamento:
${horarios(kb)}

Serviços:
${servicos(kb)}

Pagamento, cancelamento e outras regras:
${kb.policies.trim() || "(não informado)"}

Perguntas frequentes:
${perguntas(kb)}
</informacoes_do_negocio>`;
}
