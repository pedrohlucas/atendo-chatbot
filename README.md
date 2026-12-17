# Atenddo — chatbot de atendimento para pequenos negócios

Assistente com IA que atende no WhatsApp de clínicas, consultórios, salões,
barbearias e outros pequenos negócios. Ela responde preços, horários e dúvidas
frequentes com as informações do próprio negócio, marca, remarca e cancela
horários na agenda e chama a equipe quando o cliente precisa de uma pessoa.

O dono acompanha tudo por um painel: conversas, agenda, relatórios, o que a
assistente sabe e o jeito de ela falar.

> O nome do produto fica em `src/lib/brand.ts`.

## O que já funciona

| Parte | O que faz |
|-------|-----------|
| **Site** | Página de apresentação com a animação "Como funciona", exemplos por tipo de negócio, preço e o mini-formulário que já preenche o painel depois do cadastro. |
| **Contas** | Cadastro e login com e-mail e senha ou com o Google (Supabase Auth), recuperação de senha e modo "clínica de exemplo", que não precisa de conta. |
| **Painel** | Visão geral, conversas (com "assumir" e "devolver à assistente"), agenda semanal, relatórios, sobre o seu negócio, jeito de falar, conexões e conta. |
| **Assistente com IA** | Responde com o Claude (Anthropic) e usa ferramentas para consultar horários livres, marcar, remarcar, cancelar e chamar a equipe. Há um chat de teste no painel. |
| **WhatsApp** | Recebe e responde mensagens pela API oficial da Meta (WhatsApp Cloud API). |
| **Google Agenda** | Conexão por OAuth para consultar a disponibilidade e criar os eventos. Os tokens ficam cifrados no banco. |
| **Assinatura** | Teste grátis de 7 dias e plano único de R$ 97 por mês, cobrado pelo Asaas. Sem teste ou assinatura em dia, a assistente não responde no WhatsApp. |
| **Administração** | Página `/admin` com o funil das contas, só para os e-mails listados em `ADMIN_EMAILS`. |

## Tecnologias

- [Next.js](https://nextjs.org) 16 (App Router) com React 19, TypeScript e Tailwind CSS 4
- [Supabase](https://supabase.com) para login e Postgres
- [Drizzle ORM](https://orm.drizzle.team) para o banco e as migrações
- [Anthropic SDK](https://docs.claude.com) para a assistente
- WhatsApp Cloud API (Meta), Google Calendar API e Asaas
- GSAP (animação do site), Recharts (gráficos) e Zustand (estado do painel)

## Rodando localmente

Requer Node.js 20 ou mais novo.

```bash
npm install
cp .env.example .env.local   # preencha as variáveis (veja abaixo)
npm run db:migrar            # cria as tabelas no Supabase
npm run dev
```

Abra http://localhost:3000.

**Sem configurar nada:** o site e o painel de exemplo funcionam sem o
`.env.local`. Entre em `/login` e clique em **"Explorar com uma clínica de
exemplo"**. Sem `ANTHROPIC_API_KEY`, o chat de teste usa uma prévia com regras
simples no lugar da IA.

## Variáveis de ambiente

O passo a passo de cada uma está comentado em `.env.example`. Em resumo:

| Variável | Para quê |
|----------|----------|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Login e sessão (Supabase) |
| `DATABASE_URL` | Banco usado pelo site (transaction pooler, porta 6543) |
| `DATABASE_URL_DIRETA` | Só para aplicar as migrações (session pooler, porta 5432) |
| `ANTHROPIC_API_KEY` | Assistente com IA |
| `ATENDDO_MODELO` | Opcional: troca o modelo da assistente (padrão `claude-opus-5-5`) |
| `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | API oficial do WhatsApp |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Conexão com o Google Agenda |
| `ATENDDO_CHAVE` | Chave de 32 bytes que cifra os tokens do Google |
| `ASAAS_API_KEY`, `ASAAS_AMBIENTE`, `ASAAS_WEBHOOK_TOKEN` | Cobrança da assinatura |
| `ADMIN_EMAILS` | Quem pode abrir `/admin` |

> A chave do Asaas começa com `$`. No `.env.local`, escreva `\$aact_...`
> (com a barra), senão o Next.js corta a chave.

Nunca envie o `.env.local` para o Git: ele já está no `.gitignore`.

## Integrações: endereços para cadastrar

| Serviço | Onde cadastrar | Endereço |
|---------|----------------|----------|
| WhatsApp (Meta) | Webhook do app | `https://SEU-SITE/api/whatsapp/webhook` |
| Google | URI de redirecionamento do cliente OAuth | `https://SEU-SITE/api/google/callback` |
| Supabase Auth | URL de redirecionamento | `https://SEU-SITE/auth/callback` |
| Asaas | Integrações > Webhooks | `https://SEU-SITE/api/pagamento/webhook` |

Em desenvolvimento, troque `https://SEU-SITE` por `http://localhost:3000`. Os
modelos dos e-mails de confirmação de cadastro e de nova senha estão em
`supabase/templates/`.

## Banco de dados

O esquema fica em `src/db/schema.ts`, com as tabelas `negocios`, `conversas`,
`mensagens` e `agendamentos`. As migrações geradas ficam em `drizzle/`.

```bash
npm run db:gerar    # cria uma migração nova a partir do schema.ts
npm run db:migrar   # aplica as migrações no Supabase
```

## Estrutura

```
src/
  app/
    page.tsx                    site (página inicial)
    (auth)/                     login, cadastro, esqueci, nova-senha
    auth/callback/              retorno do login (Supabase)
    painel/                     painel do cliente
      conversas/ agenda/ relatorios/ conhecimento/ bot/ conexoes/ conta/
    admin/                      funil das contas
    api/
      assistente/teste/         chat de teste do painel
      whatsapp/webhook/         mensagens recebidas no WhatsApp
      google/conectar, callback conexão com o Google Agenda
      pagamento/webhook/        avisos de pagamento do Asaas
  components/
    site/                       seções do site
    painel/                     menu lateral, moldura e assinatura
    auth/                       botão "Continuar com Google"
  db/                           conexão, esquema e consultas
  lib/
    assistente/                 prompt, ferramentas, agenda e resposta da IA
    whatsapp/                   envio e recebimento de mensagens
    google/                     Google Agenda e cifra dos tokens
    pagamento/                  Asaas
    supabase/                   clientes e configuração
    assinatura.ts               regras do teste grátis e da assinatura
    knowledge-schema.ts         o que a assistente sabe do negócio
    brand.ts                    nome e textos da marca
  proxy.ts                      protege o painel e renova a sessão
drizzle/                        migrações do banco
supabase/templates/             e-mails de autenticação
```

## Scripts

| Comando | O que faz |
|---------|-----------|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Roda o build |
| `npm run lint` | Verifica o código |
| `npm run db:gerar` | Gera uma migração |
| `npm run db:migrar` | Aplica as migrações |
