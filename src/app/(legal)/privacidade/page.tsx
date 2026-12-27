import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, CONTATO_EMAIL, EMPRESA } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Política de Privacidade | ${BRAND.name}`,
  description: `Quais dados o ${BRAND.name} trata, para quê, com quem compartilha e como pedir a exclusão.`,
};

const ATUALIZADA = "22 de dezembro de 2026";
const email = <a href={`mailto:${CONTATO_EMAIL}`}>{CONTATO_EMAIL}</a>;

export default function Privacidade() {
  return (
    <article>
      <h1>Política de Privacidade</h1>
      <p className="text-sm text-grafite-2">Atualizada em {ATUALIZADA}.</p>

      <div className="resumo">
        <p>
          <strong>Em resumo:</strong> usamos os seus dados e os dos seus clientes só para fazer a assistente funcionar. Não vendemos dados, não usamos
          anúncios nem rastreadores, e você pode excluir a sua conta pelo painel quando quiser.
        </p>
      </div>

      <h2>1. Quem somos</h2>
      <p>
        O {BRAND.name} é um serviço de atendimento automático pelo WhatsApp para pequenos negócios{EMPRESA ? `, oferecido por ${EMPRESA}` : ""}. Para
        qualquer assunto sobre dados pessoais, inclusive para falar com o encarregado (DPO), escreva para {email}.
      </p>

      <h2>2. Dois tipos de dados, dois papéis</h2>
      <p>Esta política segue a Lei Geral de Proteção de Dados (Lei 13.709/2018, a LGPD). Tratamos dados de dois grupos de pessoas:</p>
      <ul>
        <li>
          <strong>Você, que usa o painel</strong> (o dono do negócio e a equipe). Para esses dados, o {BRAND.name} é o <em>controlador</em>: decide
          como e por que eles são usados.
        </li>
        <li>
          <strong>Os clientes do seu negócio</strong>, que conversam com a assistente no WhatsApp. Para esses dados, o seu negócio é o{" "}
          <em>controlador</em> e o {BRAND.name} é o <em>operador</em>: tratamos esses dados em seu nome, só para prestar o serviço que você contratou.
          Pedidos desses clientes sobre os próprios dados devem ser feitos ao seu negócio, e nós ajudamos você a atendê-los.
        </li>
      </ul>

      <h2>3. Quais dados tratamos e para quê</h2>
      <h3>Da sua conta</h3>
      <ul>
        <li><strong>Nome, e-mail e senha</strong>, para criar e proteger o seu acesso. A senha é guardada cifrada pelo provedor de login e nós não a vemos.</li>
        <li><strong>Se você entrar com o Google</strong>: nome, e-mail e foto da conta Google, para identificar você.</li>
        <li><strong>Informações do negócio</strong> que você escreve no painel (serviços, preços, horários, endereço, regras e jeito de falar), para a assistente responder.</li>
        <li><strong>E-mail e WhatsApp de contato</strong>, pedidos para liberar o teste grátis, para falar com você sobre a conta e para impedir mais de um teste por número.</li>
        <li>
          <strong>CPF ou CNPJ</strong>, só na hora de assinar. Ele vai direto para a empresa de pagamentos, para emitir a cobrança; não fica guardado no
          nosso banco. Dados de cartão são digitados na página da empresa de pagamentos e nunca passam por nós.
        </li>
        <li><strong>Aparelhos com avisos ligados</strong>: o endereço técnico que o navegador cria para receber avisos, para mandar os avisos que você pediu.</li>
      </ul>
      <h3>Dos clientes do seu negócio</h3>
      <ul>
        <li><strong>Nome e número do WhatsApp</strong>, como aparecem no perfil da pessoa.</li>
        <li><strong>Mensagens</strong> trocadas com o número do negócio. Áudios são transformados em texto; o arquivo de áudio não fica guardado.</li>
        <li><strong>Horários marcados</strong>: nome, telefone, serviço, data e observações.</li>
      </ul>
      <p>
        Esses dados são usados para responder, marcar, remarcar e cancelar horários, mandar lembretes, mostrar as conversas no painel e gerar os
        relatórios do seu negócio. Fotos, vídeos e documentos enviados pelos clientes não são baixados nem guardados.
      </p>
      <h3>Dados técnicos</h3>
      <ul>
        <li>
          Para evitar abuso (por exemplo, tentativas repetidas de senha), contamos tentativas por e-mail e por endereço IP. O e-mail e o IP são
          guardados só como um código embaralhado (hash), e os contadores são apagados em poucos dias.
        </li>
        <li>O provedor de hospedagem mantém registros técnicos de acesso por um período curto, para segurança e para corrigir erros.</li>
      </ul>

      <h2>4. Bases legais</h2>
      <ul>
        <li><strong>Execução do contrato</strong> (art. 7º, V): criar a conta, prestar o serviço, cobrar a assinatura.</li>
        <li><strong>Legítimo interesse</strong> (art. 7º, IX): segurança, prevenção de fraude no teste grátis e melhoria do serviço.</li>
        <li><strong>Cumprimento de obrigação legal</strong> (art. 7º, II): guardar registros de cobrança exigidos pela lei.</li>
        <li>Para os dados dos clientes do seu negócio, a base legal é definida pelo seu negócio, que é o controlador.</li>
      </ul>

      <h2>5. Com quem compartilhamos</h2>
      <p>Não vendemos nem alugamos dados. Usamos empresas que prestam serviços para o {BRAND.name}, cada uma só com o necessário:</p>
      <ul>
        <li><strong>Supabase</strong>: banco de dados e login.</li>
        <li><strong>Vercel</strong>: hospedagem do site e do painel.</li>
        <li><strong>Meta (WhatsApp Business)</strong>: envio e recebimento das mensagens.</li>
        <li><strong>Anthropic</strong>: inteligência artificial que escreve as respostas da assistente, quando ligada. As conversas são enviadas para gerar a resposta e não são usadas para treinar modelos, conforme os termos comerciais da Anthropic.</li>
        <li><strong>Groq</strong>: inteligência artificial que escreve as respostas da assistente (quando a Anthropic não está ligada) e transformação de áudio em texto. As conversas e os áudios são enviados só para gerar a resposta ou o texto.</li>
        <li><strong>Google</strong>: login com o Google e Google Agenda, só se você conectar.</li>
        <li><strong>Asaas</strong>: cobrança da assinatura.</li>
        <li><strong>Serviço de avisos do navegador</strong> (Google, Apple ou Mozilla, conforme o aparelho): entrega dos avisos que você ligar.</li>
      </ul>
      <p>Também podemos compartilhar dados quando a lei ou uma ordem judicial exigir.</p>

      <h2>6. Dados fora do Brasil</h2>
      <p>
        O banco de dados e a hospedagem ficam nos Estados Unidos, assim como parte dos serviços listados acima. Essa transferência é feita para
        prestar o serviço que você contratou (art. 33, IX, da LGPD), com empresas que adotam medidas de segurança compatíveis com as exigidas no Brasil.
      </p>

      <h2>7. Google Agenda e dados do Google</h2>
      <p>
        Se você conectar o Google Agenda, o {BRAND.name} lê os horários ocupados da sua agenda principal para não marcar clientes em cima de
        compromissos seus, e cria, altera e apaga os eventos dos horários marcados pela assistente. Não guardamos títulos, descrições nem
        participantes dos seus eventos. A permissão fica guardada cifrada e você pode desconectar a qualquer momento em Conexões.
      </p>
      <p>
        O uso de informações recebidas das APIs do Google segue a{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">
          Política de Dados do Usuário dos Serviços de API do Google
        </a>
        , incluindo os requisitos de Uso Limitado. Esses dados não são vendidos, não são usados para anúncios e não são usados para treinar modelos de
        inteligência artificial.
      </p>

      <h2>8. Cookies e armazenamento no navegador</h2>
      <p>Usamos só o necessário para o site funcionar:</p>
      <ul>
        <li>cookies de sessão, que mantêm você conectado ao painel;</li>
        <li>um cookie que lembra que você está explorando a clínica de exemplo;</li>
        <li>uma cópia do painel e a preferência de tema claro ou escuro, guardadas no próprio navegador.</li>
      </ul>
      <p>Não usamos cookies de publicidade nem ferramentas de rastreamento de terceiros.</p>

      <h2>9. Por quanto tempo guardamos</h2>
      <ul>
        <li>Os dados da conta, do negócio e dos clientes ficam guardados enquanto a conta existir.</li>
        <li>Ao excluir a conta, eles são apagados do nosso banco na hora. Cópias de segurança do provedor são substituídas em poucos dias.</li>
        <li>
          Do WhatsApp usado no teste grátis fica só um código embaralhado (hash), que não permite descobrir o número, para impedir um novo teste com o
          mesmo número.
        </li>
        <li>Registros de cobrança ficam com a empresa de pagamentos pelo prazo exigido pela lei.</li>
        <li>Eventos já criados no seu Google Agenda continuam lá; você pode apagá-los no próprio Google.</li>
      </ul>

      <h2 id="excluir">10. Seus direitos e como excluir os dados</h2>
      <p>
        Pela LGPD, você pode pedir a confirmação de que tratamos seus dados, acesso, correção, portabilidade, informação sobre compartilhamento,
        revisão de decisões automatizadas e exclusão.
      </p>
      <ul>
        <li><strong>Excluir a conta e todos os dados</strong>: no painel, em Conta, use o botão Excluir conta. A assinatura é cancelada e tudo é apagado na hora.</li>
        <li><strong>Corrigir dados</strong>: a maior parte pode ser editada no próprio painel.</li>
        <li><strong>Outros pedidos</strong>, ou se não conseguir entrar no painel: escreva para {email}. Respondemos em até 15 dias.</li>
      </ul>
      <p>
        Clientes de um negócio que usa o {BRAND.name} devem fazer os pedidos ao próprio negócio. Se escreverem para nós, encaminhamos ao negócio. Você
        também pode reclamar na Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>11. Segurança</h2>
      <p>
        Usamos conexão cifrada (HTTPS) em todo o site, banco de dados fechado para acesso público, permissões do Google cifradas, verificação de
        assinatura das mensagens do WhatsApp e dos avisos de pagamento, e limite de tentativas de login. Nenhum sistema é totalmente imune a falhas: se
        acontecer um incidente que possa causar risco ou dano relevante, avisamos você e a ANPD, como manda a lei.
      </p>

      <h2>12. Crianças</h2>
      <p>O painel é para negócios e não deve ser usado por menores de 18 anos.</p>

      <h2>13. Mudanças nesta política</h2>
      <p>
        Quando esta política mudar, a data no topo é atualizada. Mudanças importantes são avisadas por e-mail ou no painel antes de valer. Veja também
        os <Link href="/termos">Termos de Uso</Link>.
      </p>
    </article>
  );
}
