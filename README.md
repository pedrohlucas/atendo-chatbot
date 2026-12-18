# Atenddo — atendimento automático no WhatsApp para pequenos negócios

Assistente com IA que atende no WhatsApp de clínicas, consultórios, salões,
barbearias, óticas e outros pequenos negócios. Ela responde preços, horários e
dúvidas frequentes com as informações do próprio negócio, marca, remarca e
cancela horários na agenda e chama a equipe quando o cliente precisa de uma
pessoa.

O dono acompanha tudo por um painel: as conversas, a agenda, os relatórios, o
que a assistente sabe e o jeito de ela falar.

## Status

🚧 **Em fase de implantação no domínio próprio.** O produto está em
desenvolvimento ativo, e as funções abaixo estão sendo finalizadas para o
lançamento.

## Funcionalidades

- **Atendimento no WhatsApp:** a assistente responde na hora, inclusive fora do
  horário comercial, usando a API oficial do WhatsApp.
- **Agenda integrada:** consulta horários livres, marca, remarca e cancela, com
  integração opcional ao Google Agenda.
- **Equipe no controle:** qualquer conversa pode ser assumida por uma pessoa da
  equipe e devolvida à assistente depois.
- **Base de conhecimento:** o dono cadastra serviços, preços, horários e
  perguntas frequentes, e a assistente responde a partir disso.
- **Jeito de falar:** nome, cor, avatar e tom de voz da assistente, com um chat
  para testar antes de publicar.
- **Relatórios:** volume de conversas, horários de pico e assuntos mais
  procurados.
- **Assinatura:** teste grátis de 7 dias e plano único mensal.

## Tecnologias

- Next.js, React e TypeScript
- Tailwind CSS
- Supabase (autenticação e banco de dados Postgres)
- Drizzle ORM
- Claude (Anthropic) para a assistente
- WhatsApp Cloud API, Google Calendar API e Asaas (pagamentos)

## Organização do código

```
src/
  app/          páginas do site, telas de acesso e painel do cliente
  components/   componentes de interface
  db/           esquema e consultas do banco
  lib/          assistente, integrações e regras de negócio
drizzle/        migrações do banco
```

---

© 2026 Atenddo. Todos os direitos reservados.
