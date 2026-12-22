import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTATO_EMAIL, EMPRESA } from "@/lib/brand";
import { DIAS_DE_TESTE } from "@/lib/assinatura";

export const metadata: Metadata = {
  title: `Termos de Uso | ${BRAND.name}`,
  description: `Regras de uso do ${BRAND.name}: conta, teste grátis, assinatura, cancelamento e responsabilidades.`,
};

const ATUALIZADOS = "22 de dezembro de 2026";
const email = <a href={`mailto:${CONTATO_EMAIL}`}>{CONTATO_EMAIL}</a>;

export default function Termos() {
  return (
    <article>
      <h1>Termos de Uso</h1>
      <p className="text-sm text-grafite-2">Atualizados em {ATUALIZADOS}.</p>

      <div className="resumo">
        <p>
          <strong>Em resumo:</strong> a assistente responde seus clientes no WhatsApp com as informações que você cadastrar. Você confere o que ela
          sabe e responde pelo seu negócio. São {DIAS_DE_TESTE} dias grátis, depois um plano mensal sem fidelidade, que você cancela no painel quando quiser.
        </p>
      </div>

      <h2>1. O serviço</h2>
      <p>
        O {BRAND.name}{EMPRESA ? `, oferecido por ${EMPRESA},` : ""} é um painel na internet que liga uma assistente automática ao número de WhatsApp
        do seu negócio. A assistente responde dúvidas, marca, remarca e cancela horários na agenda, manda lembretes e chama a sua equipe quando
        precisa de uma pessoa. Ao criar uma conta, você concorda com estes termos e com a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>

      <h2>2. Conta</h2>
      <ul>
        <li>A conta é para uso de um negócio, por pessoa maior de 18 anos que possa representá-lo.</li>
        <li>Os dados informados devem ser verdadeiros. Você cuida da sua senha e responde pelo que for feito com a sua conta.</li>
        <li>Se suspeitar de uso indevido, troque a senha e escreva para {email}.</li>
      </ul>

      <h2>3. Teste grátis</h2>
      <ul>
        <li>
          Cada negócio tem direito a um teste de {DIAS_DE_TESTE} dias, liberado ao informar um e-mail e um WhatsApp de contato. O mesmo WhatsApp
          não libera outro teste, mesmo em outra conta.
        </li>
        <li>O teste não pede cartão e não vira cobrança sozinho. Para continuar depois dele, é preciso assinar.</li>
        <li>Sem teste nem assinatura, o chat de teste do painel tem um limite diário de mensagens e a assistente não responde no WhatsApp.</li>
      </ul>

      <h2>4. Assinatura e pagamento</h2>
      <ul>
        <li>O valor do plano aparece no painel antes de assinar. A cobrança é mensal, por Pix, boleto ou cartão, pela empresa de pagamentos Asaas.</li>
        <li>A assistente atende enquanto o período pago estiver em dia. Se o pagamento não for confirmado, ela para de responder no WhatsApp; os seus dados continuam guardados.</li>
        <li>Mudanças de preço são avisadas com pelo menos 30 dias de antecedência e valem a partir da cobrança seguinte.</li>
      </ul>

      <h2>5. Cancelamento e reembolso</h2>
      <ul>
        <li>Não há fidelidade nem multa. Você cancela em Conta, no painel, quando quiser.</li>
        <li>Ao cancelar, as próximas cobranças param e a assistente continua atendendo até o fim do período já pago. Não há devolução proporcional dos dias restantes.</li>
        <li>
          Você pode desistir em até 7 dias depois do primeiro pagamento e receber o valor de volta, como prevê o Código de Defesa do Consumidor.
          Para isso, escreva para {email}.
        </li>
        <li>Excluir a conta também cancela a assinatura e apaga os dados, como explica a <Link href="/privacidade#excluir">Política de Privacidade</Link>.</li>
      </ul>

      <h2>6. Suas responsabilidades</h2>
      <ul>
        <li>
          <strong>O que a assistente sabe vem de você.</strong> Preços, horários, serviços e regras cadastrados no painel são de sua
          responsabilidade. Confira e mantenha tudo atualizado.
        </li>
        <li>
          <strong>Seus clientes devem saber que falam com uma assistente automática.</strong> Informe isso, por exemplo, no perfil do WhatsApp ou na
          primeira mensagem.
        </li>
        <li>
          <strong>Dados dos seus clientes.</strong> O seu negócio é o controlador desses dados, conforme a LGPD, e deve ter base legal para tratá-los,
          inclusive o consentimento para receber mensagens como lembretes.
        </li>
        <li>
          <strong>Regras do WhatsApp.</strong> O número conectado precisa seguir as políticas do WhatsApp Business. Contas bloqueadas pela Meta por
          descumprimento não geram reembolso.
        </li>
        <li>
          <strong>Conversas que pedem uma pessoa.</strong> Quando a assistente chamar a equipe, a resposta é sua. Acompanhe o painel e os avisos.
        </li>
      </ul>

      <h2>7. O que não é permitido</h2>
      <ul>
        <li>Mandar propaganda em massa, spam ou mensagens para quem não pediu.</li>
        <li>Usar a assistente para atividades ilegais, golpes, discriminação ou para enganar pessoas.</li>
        <li>Pedir que ela dê diagnóstico médico, orientação jurídica ou outra orientação que exija um profissional habilitado.</li>
        <li>Tentar acessar dados de outras contas, burlar limites ou atrapalhar o funcionamento do serviço.</li>
      </ul>
      <p>Nesses casos, a conta pode ser suspensa ou encerrada, com aviso sempre que possível.</p>

      <h2>8. Limites do serviço</h2>
      <ul>
        <li>
          A assistente usa inteligência artificial e pode errar ou entender mal uma mensagem. Ela não substitui o seu acompanhamento, principalmente
          em assuntos importantes.
        </li>
        <li>
          Trabalhamos para manter o serviço no ar o tempo todo, mas ele depende de outras empresas (como Meta, Google e provedores de hospedagem) e
          pode ter interrupções. Manutenções planejadas são avisadas com antecedência quando possível.
        </li>
        <li>Para evitar abuso e custos fora do normal, há limites de mensagens por conversa e por dia. Quando uma conversa passa do limite, ela vai para a sua equipe.</li>
      </ul>

      <h2>9. Responsabilidade</h2>
      <p>
        Respondemos pelos danos causados por falha do serviço, nos termos da lei. Não respondemos por informações erradas cadastradas pelo negócio,
        por decisões tomadas a partir das respostas da assistente sem a conferência da equipe, nem por falhas de serviços de terceiros fora do nosso
        controle. Nada nestes termos limita direitos que o Código de Defesa do Consumidor garante.
      </p>

      <h2>10. Propriedade</h2>
      <p>
        O conteúdo que você cadastra e as conversas do seu negócio são seus. O {BRAND.name}, sua marca e seu código são nossos; usar o serviço não
        transfere esses direitos.
      </p>

      <h2>11. Mudanças nestes termos</h2>
      <p>
        Podemos atualizar estes termos. A data no topo mostra a versão atual, e mudanças importantes são avisadas por e-mail ou no painel com pelo
        menos 15 dias de antecedência. Se não concordar, você pode cancelar antes de elas valerem.
      </p>

      <h2>12. Lei e foro</h2>
      <p>
        Estes termos seguem as leis do Brasil. Fica eleito o foro do domicílio do cliente para resolver qualquer questão. Antes, fale com a gente em{" "}
        {email}: a maioria dos problemas se resolve por lá.
      </p>
    </article>
  );
}
