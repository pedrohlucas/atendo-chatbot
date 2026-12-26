# Atenddo: atendimento automático no WhatsApp para pequenos negócios

[![Verificar](https://github.com/pedrohlucas/atendo-chatbot/actions/workflows/verificar.yml/badge.svg)](https://github.com/pedrohlucas/atendo-chatbot/actions/workflows/verificar.yml)

**Site:** [atenddo.app.br](https://www.atenddo.app.br) · **Painel de exemplo (sem cadastro):** [atenddo.app.br/login](https://www.atenddo.app.br/login), botão "Explorar com uma clínica de exemplo"

Assistente que atende no WhatsApp de clínicas, consultórios, salões e outros
pequenos negócios. Ela responde preços, horários e dúvidas com as informações
do próprio negócio, marca e remarca horários na agenda, entende áudio e chama
a equipe quando o cliente precisa de uma pessoa. O dono acompanha tudo por um
painel.

![Página inicial](docs/telas/landing.png)

## O que dá para fazer

| | |
|---|---|
| ![Conversas](docs/telas/conversas.png) | **Conversas:** tudo o que a assistente respondeu, em tempo real. Qualquer conversa pode ser assumida por alguém da equipe e devolvida depois. |
| ![Agenda](docs/telas/agenda.png) | **Agenda:** a assistente consulta horários livres, marca, remarca e cancela. Sincroniza com o Google Agenda e manda lembrete no dia anterior. |
| ![Jeito de falar](docs/telas/assistente.png) | **Jeito de falar:** nome, tom de voz e regras da assistente, com um chat para testar antes de publicar. |
| ![Relatórios](docs/telas/relatorios.png) | **Relatórios:** volume de conversas, horários de pico e assuntos mais procurados. |

Também tem avisos no celular do dono (Web Push) quando um cliente pede uma
pessoa, transcrição de áudios, teste grátis de 7 dias e assinatura mensal com
cobrança automática.

## Tecnologias

- **Next.js 16** (App Router, Server Actions), **React 19**, **TypeScript**, **Tailwind CSS 4**
- **Supabase**: autenticação (e-mail e Google) e Postgres com RLS em todas as tabelas
- **Drizzle ORM** e migrações versionadas
- **WhatsApp Cloud API** (Meta), **Google Calendar API**, **Asaas** (pagamentos), **Web Push**
- **Vitest** e **GitHub Actions** (testes, tipos e lint a cada push)
- Hospedagem na **Vercel**, com tarefa agendada (cron) para os lembretes

## Decisões que valem destacar

- **Webhooks seguros:** as mensagens do WhatsApp só são aceitas com assinatura
  HMAC válida, e os avisos de pagamento com token secreto. As comparações de
  segredo são feitas em tempo constante.
- **Resposta rápida para a Meta:** o webhook responde em milissegundos e
  processa a mensagem depois (`after()` do Next.js), para a Meta não reenviar.
- **Cada negócio só vê o que é dele:** toda ação do servidor confere o dono
  antes de ler ou gravar, e o banco reforça isso com RLS.
- **Limites de uso** em cadastro, login e envio de mensagens, para evitar abuso.
- **Acessibilidade:** contraste WCAG AA conferido com axe-core em todas as
  páginas, nos temas claro e escuro e no celular.
- **LGPD:** Termos de Uso, Política de Privacidade e exclusão de conta pelo
  próprio painel.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # preencha as chaves
npm run db:migrar
npm run dev
```

O painel de exemplo funciona sem nenhuma chave externa.

## Organização do código

```
src/
  app/          páginas, rotas de API (webhooks, cron) e painel
  components/   componentes de interface
  db/           esquema do banco (Drizzle)
  lib/          assistente, integrações e regras de negócio
drizzle/        migrações do banco
docs/telas/     capturas de tela deste README
```

---

Feito por [Pedro Henrique](https://github.com/pedrohlucas), estudante de Análise
e Desenvolvimento de Sistemas.
