---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 17
subsystem: auth
tags: [jwt, jose, nestjs, zod, security, bdd, vitest]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "AuthGuard global, verifySupabaseJwt, @Public(), AuthContext e as variáveis de auth/bot no env.ts (plano 03-01)"
provides:
  - "Matriz negativa de 12 tokens ilegítimos contra o AppModule real (SEC-01)"
  - "Falha fechada por configuração: produção sem as variáveis de auth e do bot não sobe"
  - "Cenários BDD @http da validação de JWT em docs/bdd/api-jwt.feature.md"
affects: [03-06, deploy-render, smoke-container]

actuals:
  tokens: 9000
  tasks: 1
  commits: 2
plan_head_before: 108a0bc009272eeadc0327de000d5e7be551156a
plan_head_after: 86c0037bdaa7710a59bd08dc9d0b38d81c0f902c

tech-stack:
  added: []
  patterns:
    - "Matriz negativa por it.each sobre a HTTP real, comparando o corpo do 401 inteiro"
    - "superRefine de produção com tabela de chaves obrigatórias; a mensagem cita só a chave"

key-files:
  created:
    - docs/bdd/api-jwt.feature.md
  modified:
    - apps/api/test/auth.http-spec.ts
    - apps/api/src/config/env.ts
    - apps/api/src/config/env.spec.ts

key-decisions:
  - "O guard e o verifySupabaseJwt do 03-01 não precisaram de mudança: toda a matriz negativa já passava contra eles e ficou como guarda de regressão"
  - "SUPABASE_URL com http: continua aceita fora de produção (stack local do Supabase); em produção falha com 'deve usar https:'"

patterns-established:
  - "Falha fechada em duas camadas: env.ts impede o boot de produção sem auth; o guard responde 401 se mesmo assim faltar resolver"

requirements-completed: [SEC-01]

duration: 14min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 17: Matriz negativa de JWT e produção fechada sem configuração de auth

**Doze tokens ilegítimos (exp, nbf, iss, aud, alg none, HS256, chave alheia com kid copiado, kid desconhecido e malformado, texto solto, Basic, Bearer vazio) recebem o mesmo 401 pela HTTP real, e a API de produção deixa de subir sem as variáveis de auth e do bot.**

## Performance

- **Duration:** 14 min
- **Tasks:** 1 (tracer, ciclo RED e GREEN)
- **Files modified:** 4 (1 criado, 3 modificados)

## Accomplishments

- `docs/bdd/api-jwt.feature.md` com 9 cenários (`@http`, mais um `@unit` da configuração de produção), escrito antes dos testes.
- `apps/api/test/auth.http-spec.ts`: `it.each` com 12 casos negativos, cada um comparando o corpo `{"message":"Unauthorized","statusCode":401}` inteiro e checando que o texto não vaza `jose`, `JWT`, `signature` etc.; caso do papel (`role: 'service_role'` + `app_metadata.role: 'admin'`) provando que o `AuthContext` devolve só `sub`, `sessionId` e `token`; caso de falha fechada com o app montado sem `SUPABASE_URL` e sem resolver (token bem formado recebe 401, `/health/live` segue 200).
- `apps/api/src/config/env.ts`: o `superRefine` exige, em `NODE_ENV=production`, `DATABASE_URL`, `SUPABASE_URL` (com `https:`), `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` e `DISCORD_MEMBER_ROLE_IDS` não vazio; `BOOTSTRAP_ADMIN_DISCORD_IDS` segue opcional. Erro cita só a chave.
- `apps/api/src/config/env.spec.ts`: 5 chaves via `it.each`, vazio tratado como ausente, `http:` recusado sem ecoar valor, e prova de que nenhum valor de variável aparece na mensagem.

## Task Commits

1. **Task 1 (RED):** `d79a6d8` test(03-17): add failing negative JWT matrix and production env checks (7 casos de `env.spec.ts` falhando; a matriz HTTP já passava)
2. **Task 1 (GREEN):** `86c0037` feat(03-17): close the API on missing auth config and reject forged tokens

## TDD Gate Compliance

- RED: `test(03-17)` `d79a6d8` antes do `feat(03-17)` `86c0037`. Falhas reais de asserção em `env.spec.ts` (7 falhas: `error?.message` indefinido, pois `loadEnv` não lançava erro). Avaliação semântica: o alvo executou e falhou na asserção planejada (a produção não exigia as chaves), não por import, sintaxe ou fixture. A matriz HTTP passou já no RED porque o guard do 03-01 era correto; os casos ficaram como guarda de regressão, como o plano previa.
- GREEN: `superRefine` de produção; 31 testes do `env.spec.ts` e 18 do `auth.http-spec.ts` passam.
- REFACTOR: não houve.

## Decisions Made

- Guard intocado: nenhum caso negativo passou (200), então não houve o que corrigir no `AuthGuard`/`verifySupabaseJwt`.
- O teste existente "aceita produção com DATABASE_URL postgres" foi atualizado para incluir as novas variáveis obrigatórias (mudança de comportamento intencional, não afrouxamento da matriz).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `test/sentry.http-spec.ts` falhou na primeira rodada completa do projeto `http` por falta do `dist` (o teste sobe o build real). Depois do `turbo run build` (disparado pelo lint/typecheck) ele passa, 6/6. Não tem relação com este plano.

## Pontos para o orquestrador / próximos planos

- **`scripts/smoke-container.sh`** (fora do escopo deste plano, não alterado) sobe a imagem com `-e NODE_ENV=production` e só `DATABASE_URL`. Com a checagem nova o contêiner morre no boot por falta das variáveis de auth e do bot; o smoke vai falhar com `SMOKE_FAIL health_live` até receber valores fictícios (por exemplo `SUPABASE_URL=https://smoke.invalid`, `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_MEMBER_ROLE_IDS`) e `DISCORD_SYNC_ENABLED=false`. Precisa de Docker, que não estava disponível neste ambiente.
- **Deploy na Render:** antes do próximo deploy, conferir que `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID` e `DISCORD_MEMBER_ROLE_IDS` estão definidas no painel, senão a API não sobe (é o comportamento desejado, D-01).

## Comandos que não puderam rodar (Docker indisponível)

Nenhum deste plano depende de Docker. Os testes `int` e o `smoke-container.sh` (ver acima) ficam para o orquestrador.

## Verificação executada

- `pnpm turbo run test:http --filter=@blog/api -- test/auth.http-spec.ts`: 18 passando (12 casos da matriz).
- `pnpm turbo run test --filter=@blog/api -- src/config/env.spec.ts`: 31 passando.
- `pnpm --filter @blog/api exec vitest run --project http`: 54 passando (com o build feito); projeto `unit`: 35 passando.
- `pnpm turbo run lint typecheck --filter=@blog/api`: 0 avisos, 0 erros. `pnpm run format:check`: limpo.
- `bash scripts/smoke-local.sh --degraded`: `SMOKE_LOCAL_DEGRADED_OK`.
- Acceptance: 9 linhas `## Cenário:` (>= 8); `it.each` em `auth.http-spec.ts` = 1 (>= 1); `SUPABASE_URL|DISCORD_GUILD_ID` em `env.ts` = 6 (>= 4); commit `test(03-17)` antes do `feat(03-17)`.

## Known Stubs

None.

## Threat Flags

None - nenhuma superfície nova além do registro de ameaças do plano (T-03-55, T-03-56, T-03-57 mitigadas).

## Self-Check: PASSED

- docs/bdd/api-jwt.feature.md, apps/api/test/auth.http-spec.ts, apps/api/src/config/env.ts, apps/api/src/config/env.spec.ts presentes.
- Commits `d79a6d8` e `86c0037` presentes na branch.
