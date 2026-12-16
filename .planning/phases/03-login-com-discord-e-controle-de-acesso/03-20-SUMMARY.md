---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 20
subsystem: api
tags: [throttler, rate-limit, nestjs, security]
requires: [03-07, 03-08]
provides:
  - SubThrottlerGuard (tracker por sub, IP so para anonimo)
  - ThrottlerModule com o throttler `padrao` (120/min, memoria)
affects: [03-21]
tech-stack:
  added: []
  patterns: ["throttler nomeado `padrao`; SkipThrottle precisa nomear o throttler"]
key-files:
  created: [apps/api/src/auth/sub-throttler.guard.ts]
  modified:
    - apps/api/src/app.module.ts
    - apps/api/src/identidade/me.controller.ts
    - apps/api/src/identidade/admin-pessoas.controller.ts
    - apps/api/src/status/status.controller.ts
    - apps/api/src/health/health.controller.ts
    - apps/api/src/debug/debug.controller.ts
    - apps/api/test/papeis.int-spec.ts
key-decisions:
  - "Limite por `sub` para rotas autenticadas; `req.ip` (trust proxy numerico) so para anonimo"
  - "Armazenamento em memoria (um container so)"
requirements-completed: [SEC-01, AUTH-05]
status: complete
commits: 2
plan_head_before: 565138d75011577c565ef196746710241d4000f4
plan_head_after: 62118b859319106e5685c4e49e0d518630eae636
duration: ~15min
completed: 2026-12-11
actuals:
  tokens: 6000
  tasks: 1
  commits: 2
---

# Phase 3 Plan 20: Limite de taxa por usuario Summary

Limite de taxa por `sub` via `SubThrottlerGuard` (APP_GUARD entre `AuthGuard` e `RolesGuard`): 20/min em `POST /me/sessao`, 30/min nas mutacoes do painel, status/health/debug fora do limitador; o `@Throttle` de 10/min do 03-08 em `/admin/ressincronizar` agora vale.

## Commits
- f3b0e6f `test(03-20)`: RED (21o login e 31a mutacao retornavam 200).
- 62118b8 `feat(03-20)`: GREEN.

## Testes
- Integracao (`papeis.int-spec.ts`, bloco "limite de taxa por usuario"): 3 casos; suite int completa 101/101.
- Unit 68/68, HTTP 54/54, lint, typecheck e `format:check` verdes.

## Deviations from Plan

**1. [Rule 1 - Bug] `@SkipThrottle()` sem argumento nao pula o throttler `padrao`**
- **Found during:** GREEN (ping 121 de `/health/live` retornou 429)
- **Issue:** `@SkipThrottle()` so pula o throttler chamado `default`; o nosso se chama `padrao`.
- **Fix:** `@SkipThrottle({ padrao: true })` em Status, Health e Debug.
- **Files:** status.controller.ts, health.controller.ts, debug.controller.ts
- **Commit:** 62118b8

## Notas
- O cliente Prisma (`src/generated`, ignorado pelo git) e o build de `@blog/shared` tiveram de ser gerados no worktree para rodar o vitest direto; nada commitado.
- Arquivos do 03-21 (`admin-discord.controller.ts`, `discord-sync.service.ts`, `discord.client.ts`, `sincronizacao.int-spec.ts`) nao foram tocados. `app.module.ts` mudou so por 3 imports/linhas.
- STATE.md, ROADMAP.md e state.json nao foram alterados (instrucao do orquestrador).

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
