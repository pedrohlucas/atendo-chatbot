# Atendo — chatbot de atendimento para pequenos negócios

Plataforma que coloca um assistente virtual no WhatsApp de clínicas, consultórios,
escritórios de advocacia e outros pequenos negócios: responde preços, horários e
dúvidas frequentes, agenda clientes e passa para a equipe quando precisa de um humano.

> "Atendo" é um nome provisório — trocar em `src/lib/brand.ts`.

## Roteiro

| Fase | O quê | Status |
|------|-------|--------|
| 1 | **Painel do cliente** — login, base de conhecimento, personalidade do bot, conversas, agenda, relatórios, conexões | ✅ interface pronta (dados locais) |
| 2 | **Landing page** — com o mini-formulário que pré-preenche a base de conhecimento após a compra | ⏳ |
| 3 | **Motor** — backend, banco, autenticação real, WhatsApp Cloud API, IA, Google Agenda | ⏳ |

## Rodando localmente

```bash
npm install
npm run dev
```

Abra http://localhost:3000 e clique em **"Explorar com uma clínica de exemplo"**
para ver o painel com dados de demonstração.

## Estrutura

```
src/
  app/
    (auth)/login, cadastro     telas de acesso
    painel/                    painel do cliente
      conversas/ agenda/ relatorios/
      conhecimento/ bot/ conexoes/ conta/
  components/                  UI compartilhada e menu lateral
  lib/
    types.ts                   modelo de dados (vira o contrato da API)
    knowledge-schema.ts        esquema da base de conhecimento (compartilhado com a landing)
    store.ts                   estado do painel — provisório, salvo no navegador
    mock-data.ts               dados de demonstração
    bot-preview.ts             simulador de respostas (substituído pela IA na fase 3)
    stats.ts                   métricas dos relatórios
```

### Importante (fase atual)

Os dados ficam no `localStorage` do navegador e o login não valida senha. Isso é
proposital para validar a interface rápido — **não usar com clientes reais** antes
da fase 3 (backend com autenticação de verdade).
