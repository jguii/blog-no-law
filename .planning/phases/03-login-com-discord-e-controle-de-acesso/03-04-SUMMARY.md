---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 04
subsystem: infra
tags: [discord, supabase-auth, render, vercel, runbooks, checkpoint]

requires: []
provides:
  - "Aplicação OAuth e bot só leitura do Discord criados, sem intents privilegiadas"
  - "scripts/discord-bot-check.mjs (DISCORD_BOT_OK) e scripts/verify-supabase-auth.mjs (SUPABASE_AUTH_OK), com testes"
  - "Runbooks: discord.md, supabase-producao.md (Auth com Discord), render.md, rotacao-segredos.md"
  - "Supabase Auth de produção: Discord ligado, e-mail e anônimo desligados, Site URL e uma Redirect URL exatas, JWT ES256"
  - "Variáveis de produção gravadas na Render (Save only) e na Vercel (Production), sem deploy"
affects: [03-16]

actuals:
  tasks: 3
  commits: 2

key-files:
  created:
    - scripts/discord-bot-check.mjs
    - scripts/discord-bot-check.test.mjs
    - scripts/verify-supabase-auth.mjs
    - scripts/verify-supabase-auth.test.mjs
    - docs/runbooks/discord.md
    - docs/runbooks/rotacao-segredos.md
  modified:
    - docs/runbooks/supabase-producao.md
    - docs/runbooks/render.md

requirements-completed: [AUTH-06]
---

# Plano 03-04: Discord, bot só leitura e Auth de produção

**O bot real do clã lê cargos, membros, não-membros e usuários sem intent privilegiada. O Supabase de produção está configurado para entrar só com o Discord. As variáveis da Fase 3 estão gravadas na Render e na Vercel, à espera do deploy do 03-16.**

## Tarefas

1. **Task 1 (checkpoint humano).** O autor criou a aplicação e o bot do Discord: Public Bot desligado, só View Channels, token salvo em `~/.config/blog-no-law/discord-bot.token` (modo 600). IDs do servidor, dos 6 cargos do clã, do admin inicial, de um não-membro e o convite foram gravados em `~/.config/blog-no-law/production.env` (fora do repositório, com backup).
2. **Task 2 (tracer TDD).** Commits `acd120a` (RED) e `41bd372` (GREEN). A execução real de `scripts/discord-bot-check.mjs` deu: PASS cargos total=43, PASS membro cargos=3, PASS nao-membro 404 code=10007, PASS usuario 200, `DISCORD_BOT_OK`. As premissas A1 a A3 do RESEARCH estão confirmadas.
3. **Task 3 (checkpoint humano).** O autor configurou o Discord (redirect do Supabase), o Supabase Auth, a Render e a Vercel. `node scripts/verify-supabase-auth.mjs` em 2026-12-11 deu: PASS discord-ligado, PASS email-desligado, PASS anonimo-desligado, PASS cadastro-aberto, PASS jwks ES256, `SUPABASE_AUTH_OK`. A medição anterior à configuração dos painéis deu `SUPABASE_AUTH_FAIL` (discord e e-mail), o que prova que o script distingue os dois estados.

## Verificação do que a API não lê

- **Render:** a API não lista variáveis (o token dá 403). Na revisão, o autor achou e corrigiu uma `SUPABASE_PUBLISHABLE_KEY` com valor gerado pelo botão "Generate" da Render. O autor confirmou as 6 chaves e o Save only.
- **Vercel:** não há token. O autor confirmou as 4 chaves só em Production, sem redeploy.
- Redirect URL exata e "Allow users without an email": confirmados pelo autor. O login real do 03-16 prova tudo de ponta a ponta, inclusive a premissa A4 (`apikey` em `/auth/v1/user`).

## Desvios

- O `clip.exe` não estava no PATH do WSL (interop sem as pastas do Windows). O runbook continua válido com o caminho completo `/mnt/c/Windows/System32/clip.exe`.
- Nenhum segredo passou pelo chat, pelos logs ou pelo repositório.

## Pendências para o 03-16

- Deploy da imagem da Fase 3 na Render e redeploy na Vercel. As variáveis já estão lá.
- Se o login real falhar com 401 no `/auth/v1/user`, conferir primeiro a `SUPABASE_PUBLISHABLE_KEY` da Render, por causa do episódio do botão "Generate".
