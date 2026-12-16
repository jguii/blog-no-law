---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 18
subsystem: auth
tags: [discord, supabase-auth, fail-closed, timeouts, vitest]
requires:
  - phase: 03-06
    provides: DiscordRestClient, SupabaseAuthHttpClient, servidores falsos
provides:
  - "discord.client.spec.ts: 12 casos de borda (10007, 404 outro code, 401, 403, 5xx, prazo, sem token)"
  - "supabase-auth.client.spec.ts: 10 casos (apikey, snowflake, schema, prazo injetavel)"
  - "SUPABASE_AUTH_OPCOES: prazo injetavel do cliente do Supabase"
affects: [03-08]
key-files:
  created:
    - apps/api/src/discord/discord.client.spec.ts
    - apps/api/src/supabase/supabase-auth.client.spec.ts
  modified:
    - apps/api/src/supabase/supabase-auth.client.ts
key-decisions:
  - "Prazo do Discord segue 10 s com retries 2 (ate 3 tentativas), como o plano; nao foi reduzido"
  - "Comparacao id do usuario x sub continua no SessaoService (03-06), nao no cliente"
requirements-completed: [AUTH-03, SEC-01]
status: complete
actuals:
  tokens: 9000
  tasks: 1
  commits: 2
plan_head_before: 3df98542a82e0c07de5d3a692ef56230379a1bd6
commits: 2
plan_head_after: 3d207962fc70b347a6fd9c71339640e6329ef3a2
---

# Phase 03 Plan 18: Clientes Discord e Supabase endurecidos Summary

**Os dois clientes externos foram provados contra servidores node:http de porta 0: so 404 com code 10007 vira `fora`, todo outro codigo, prazo ou corpo estranho vira falha fechada, e o prazo do Supabase passou a ser injetavel.**

## TDD

- RED `cbbb78f`: os dois specs. Falhou por asserção só o caso "atraso acima do prazo injetado" do Supabase (o construtor ignorava o prazo e devolvia `ok`); os demais casos já passavam porque o 03-06 já mapeava os códigos corretamente.
- GREEN `3d20796`: `SupabaseAuthHttpClient` aceita `SUPABASE_AUTH_OPCOES` opcional (`{ timeout }`, padrão 5000 ms). O Discord já tinha `DISCORD_REST_OPCOES` do 03-06; o spec o usa com 150 ms.

## Deviations from Plan

1. **[Escolha] Discord não precisou de mudança de código.** O mapeamento do 03-06 (10007 ⇒ fora; 401 token; 403 acesso; 429 limite; resto servidor/rede; token restaurado após falha) já atendia a todos os casos; só ganhou cobertura.
2. **[Escolha] "id do usuário diferente do sub ⇒ invalido" fica no serviço.** O cliente mantém a assinatura `buscarIdentidade(token)` (decisão do 03-06) e devolve o `authUserId`; a comparação com `sub` é feita em `sessao.service.ts` e coberta pelo `sessao.int-spec.ts`. O spec do cliente só prova que o id do usuário é devolvido sem alteração.
3. **Prazo real do Discord:** mantido 10 s com 2 repetições (até 3 tentativas, pior caso ~30 s por conferência), como o plano define. Redução fica como decisão futura (ex.: 03-08), pois o `@discordjs/rest` repete em timeout. O teste de 5xx prova no máximo 3 tentativas.

## Verificação

- `vitest run --project unit` (68 testes), `pnpm turbo run lint typecheck --filter=@blog/api` e `pnpm run format:check`: verdes.
- NÃO executado (Docker/integração pertencem a outro agente): `docker compose -f compose.test.yaml up -d --wait && pnpm turbo run test:integration --filter=@blog/api`. Orquestrador deve rodar após o merge para confirmar que `sessao.int-spec.ts` continua verde.
- A4 (`apikey` em `/auth/v1/user`) continua provada só contra o falso.

## Known Stubs

Nenhum.

## Self-Check: PASSED

Arquivos e commits `cbbb78f` (test) e `3d20796` (feat) presentes, test antes de feat; `grep -c 10007` no spec do Discord >= 1; `discord.js` ausente de `apps/api/package.json`.
