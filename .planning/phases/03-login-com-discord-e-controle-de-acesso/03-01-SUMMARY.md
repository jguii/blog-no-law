---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 01
subsystem: auth
tags: [jwt, jose, jwks, es256, nestjs, guard, supabase, zod, env]

requires:
  - phase: 01-esqueleto-no-ar-com-testes-e-ci
    provides: AppModule.forRoot, loadEnv, molde dos http-spec, APP_ENV
provides:
  - AuthGuard global (APP_GUARD) que valida o JWT do Supabase por JWKS (ES256, issuer, audience)
  - "@Public(), @CurrentAuth() e o tipo AuthContext"
  - JWT_KEY_RESOLVER injetável e AppModule.forRoot(env, { keyResolver }) para teste
  - env da API com todas as variáveis da fase (Supabase, bot do Discord, listas de snowflakes)
  - 9 pacotes da fase instalados com versão exata num único lockfile
affects: [03-02, 03-03, 03-05, 03-06, 03-07, 03-08, 03-17, 03-20]

actuals:
  tokens: 5300
  tasks: 2
  commits: 3

tech-stack:
  added:
    - "api: jose 6.2.17, @discordjs/rest 2.6.3, discord-api-types 0.38.59, @nestjs/schedule 12.0.4, @nestjs/throttler 6.7.1"
    - "web: @supabase/ssr 0.12.7, @supabase/supabase-js 2.119.0; dev pg 8.23.1, @types/pg 8.23.1"
  patterns:
    - "Guard global de falha fechada: o padrão é exigir JWT, @Public() é a exceção explícita"
    - "Resolver de chaves injetável por símbolo (remoto em produção, createLocalJWKSet em teste)"
    - "Listas de snowflakes por vírgula no env, com erro citando só a chave"

key-files:
  created:
    - apps/api/src/auth/jwt-verifier.ts
    - apps/api/src/auth/auth.guard.ts
    - apps/api/src/auth/decorators.ts
    - apps/api/test/auth.http-spec.ts
  modified:
    - apps/api/package.json
    - apps/web/package.json
    - pnpm-lock.yaml
    - apps/api/src/config/env.ts
    - apps/api/src/config/env.spec.ts
    - apps/api/src/app.module.ts
    - apps/api/src/status/status.controller.ts
    - apps/api/src/health/health.controller.ts
    - apps/api/src/debug/debug.controller.ts
    - apps/api/test/security.http-spec.ts

key-decisions:
  - "O guard só lê `sub` e `session_id` do token; `role` e `app_metadata` nunca são consultados (papéis do blog vivem na tabela de perfis)"
  - "Sem resolver de chaves ou sem SUPABASE_URL, tudo que não é @Public() responde 401 (nunca modo permissivo)"
  - "REDACT_PATHS ganhou access_token, refresh_token e provider_token no mesmo arquivo para o 03-17 não tocar no app.module.ts"

patterns-established:
  - "Rota nova nasce protegida: só @Public() a libera"
  - "Teste de auth assina ES256 em tempo de execução, sem chave no repositório"

requirements-completed: [SEC-01]

duration: 40min
completed: 2026-12-06
status: complete
commits: 3
plan_head_before: dd91c377663e3239f7694c04410f113a3da6b409
plan_head_after: 4652b4c33f18a9d1470eb745f20620d4606f1360

coverage:
  - id: D1
    description: "Um JWT ES256 válido atravessa o guard global e chega à rota protegida com o sub correto; sem Authorization a resposta é 401 com o corpo padrão do Nest"
    requirement: SEC-01
    verification:
      - kind: integration
        ref: "apps/api/test/auth.http-spec.ts (pnpm turbo run test:http --filter=@blog/api)"
        status: pass
    human_judgment: false
  - id: D2
    description: "/status, /health, /health/live, /health/ready e /_debug/error seguem públicos e os http-spec da Fase 1 continuam verdes"
    requirement: SEC-01
    verification:
      - kind: integration
        ref: "apps/api/test/{app,security,logging,sentry,auth}.http-spec.ts (40 testes)"
        status: pass
    human_judgment: false
  - id: D3
    description: "env.ts aceita as variáveis da fase (listas de snowflakes aparadas, DISCORD_API_BASE e DISCORD_SYNC_ENABLED com padrão, erros só com a chave)"
    verification:
      - kind: unit
        ref: "apps/api/src/config/env.spec.ts (22 testes)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Os 9 pacotes aprovados estão instalados com versão exata e allowBuilds ficou intocado"
    verification:
      - kind: other
        ref: "node -e PINS_OK; pnpm install --frozen-lockfile; grep ': true' pnpm-workspace.yaml"
        status: pass
    human_judgment: false
---

# Phase 03 Plan 01: Guard global de JWT do Supabase (tracer) Summary

**AuthGuard global na API valida o JWT do Supabase com `jose` por JWKS (somente ES256, issuer e audience exatos), com resolver de chaves injetável, `@Public()` nas rotas da Fase 1 e os 9 pacotes da fase fixados em versão exata.**

## Performance

- **Duração:** ~40 min na continuação (Task 2); a Task 1 foi o checkpoint de aprovação.
- **Tarefas:** 2 (Task 1 checkpoint humano aprovado; Task 2 tracer TDD concluído)
- **Arquivos:** 14 em `files_modified` (4 novos, 10 alterados), dentro da exceção aceita no D-32

## Accomplishments

- **Task 1 (checkpoint, T-03-SC):** o autor respondeu "Aprovado" para os 9 pacotes exatamente como listados, sem exceções. Pré-checagem do orquestrador em 2026-12-06 com `npm view`: cada versão existe, aponta para o repositório oficial e não declara `preinstall`/`install`/`postinstall`, então `allowBuilds` não mudou. Esta tarefa não gerou commit.
- **Instalação (commit `98bd085`):** `@supabase/ssr@0.12.7` e `@supabase/supabase-js@2.119.0` no web; `pg@8.23.1` e `@types/pg@8.23.1` como dev no web; `jose@6.2.17`, `@discordjs/rest@2.6.3`, `discord-api-types@0.38.59`, `@nestjs/schedule@12.0.4` e `@nestjs/throttler@6.7.1` na API, todos com `--save-exact`. `pnpm install --frozen-lockfile` passa e `pnpm-workspace.yaml` não foi tocado (continuam só as 2 linhas `: true`). O pnpm não avisou de script de build ignorado.
- **Guard (commit `4652b4c`):** `AuthGuard` é o primeiro `APP_GUARD`. Rota ou classe com `@Public()` passa; as demais exigem `Authorization: Bearer <jwt>`, verificado por `verifySupabaseJwt` (`algorithms: ['ES256']`, `issuer = SUPABASE_URL + /auth/v1`, `audience: 'authenticated'`). Qualquer falha (sem cabeçalho, formato errado, resolver nulo, `SUPABASE_URL` ausente, erro do `jose`) vira `UnauthorizedException()` sem mensagem própria, sem logar token nem código do erro. Sucesso grava `request.auth = { sub, sessionId, token }`.
- **Resolver injetável:** `JWT_KEY_RESOLVER` usa `createRemoteJWKSet` (cache de 10 min, cooldown de 30 s, timeout de 5 s) em produção; `AppModule.forRoot(env, { keyResolver })` troca por `createLocalJWKSet` nos testes, com um par ES256 gerado em tempo de execução (nenhuma chave no repositório).
- **Env:** `SUPABASE_URL` (http/https, sem barra final), `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_MEMBER_ROLE_IDS` e `BOOTSTRAP_ADMIN_DISCORD_IDS` (listas de snowflakes aparadas, padrão `[]`), `DISCORD_API_BASE` (padrão `https://discord.com/api`) e `DISCORD_SYNC_ENABLED` (padrão `true`). Sem `superRefine` novo: a checagem de produção é do 03-17.
- **Redação de logs:** `REDACT_PATHS` ganhou `*.access_token`, `*.refresh_token` e `*.provider_token`.

## TDD

- **RED (commit `c4c4273`):**
  - `env.spec.ts`: 7 casos novos falharam por asserção (`expected undefined to be ...`), com o alvo executando de fato. Avaliação semântica: RED válido, falha pelo motivo planejado (chaves ainda inexistentes no schema).
  - `auth.http-spec.ts`: falhou na carga do módulo (`Cannot find module '../src/auth/decorators.js'`), como o plano previa ("módulos não existem"). Avaliação semântica: isso é um RED por falha de carga, não por asserção; o classificador `tdd-red-evidence` classificaria como `fixture_or_load_failure`. A tarefa é `type="tracer"` num plano `type: execute`, então o gate de plano TDD não se aplica estritamente, mas registro a limitação. O comportamento foi comprovado no GREEN com os 4 casos passando e os `http-spec` da Fase 1 intactos.
- **GREEN (commit `4652b4c`):** 4 casos de `auth.http-spec.ts` + 22 de `env.spec.ts` + todos os http-spec existentes passam.
- **REFACTOR:** nenhum.
- Observação de ambiente: o primeiro RED do http-spec falhou antes por artefatos de build ausentes no worktree (`src/generated/prisma` e `@blog/shared` compilado). Rodei `prisma generate` e o build do `shared` (ambos ignorados pelo git) para chegar ao RED real.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Bloqueio] Commit separado para a instalação**
- **Found during:** Task 2, passo 1
- **Issue:** o plano manda instalar e depois escrever o RED como "primeiro commit da tarefa"; o RED só pode conter testes, e `package.json`/lockfile precisam de commit próprio para o histórico ficar atômico.
- **Fix:** commit `chore(03-01)` com a instalação antes do `test(03-01)`; a ordem exigida (`test` antes de `feat`) é mantida.
- **Files modified:** `apps/api/package.json`, `apps/web/package.json`, `pnpm-lock.yaml`
- **Commit:** `98bd085`

Nenhum outro desvio. **Total:** 1 ajuste de organização de commits. **Impacto:** nenhum no escopo nem no resultado.

## Issues Encountered

- **Docker indisponível:** o comando `docker` não existe neste ambiente WSL. Nada do que esta tarefa verifica depende de Postgres real (`test:integration` não faz parte das verificações do plano), então não houve verificação pulada. Não tentei instalar binários de banco.
- Nenhum item de `<verify>` ou `<verification>` deixou de rodar.

## Verification

| Comando | Resultado |
|---|---|
| `node -e` dos pins (verify 1) | `PINS_OK` |
| `pnpm install --frozen-lockfile` | passa, lockfile em dia |
| `pnpm turbo run test:http --filter=@blog/api` | 5 arquivos, 40 testes verdes (inclui `test/auth.http-spec.ts`) |
| `pnpm turbo run test --filter=@blog/api -- src/config/env.spec.ts` | 22 testes verdes |
| `pnpm turbo run test lint typecheck --filter=@blog/api` | verde (26 testes unit, 0 avisos de lint, typecheck ok) |
| `bash scripts/smoke-local.sh --degraded` | `SMOKE_LOCAL_DEGRADED_OK` |
| Critérios de aceite | `@Public()` = 1 em cada controller; `APP_GUARD` = 2 (>= 1); `algorithms: ['ES256']` = 1; `provider_token` = 1; `: true` em `pnpm-workspace.yaml` = 2 linhas; `test(03-01)` antes de `feat(03-01)` |

Tracer feedback gate: `<verify>` só tem comandos automatizados e `HUMAN_VERIFY_MODE` é `end-of-phase`, então reexecutei o verify de ponta a ponta (passou) e segui sem checkpoint.

## Known Stubs

Nenhum. `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_SYNC_ENABLED` e `DISCORD_API_BASE` entram no `env` mas ainda não têm consumidor: é intencional (o 03-06 e o 03-08 os usam) e foi decidido no plano para ninguém mais editar o `env.ts`.

## Threat Flags

Nenhum novo. Mitigações do registro de ameaças cobertas aqui: T-03-01/T-03-02 (algoritmo, issuer e audience fixos; a matriz negativa completa é do 03-17), T-03-03 (resolver nulo ou `SUPABASE_URL` ausente dá 401), T-03-04 (corpo único do Nest, token fora do log, `REDACT_PATHS` ampliado), T-03-SC (checkpoint, `--save-exact`, `--frozen-lockfile`, `allowBuilds` intocado).

## Self-Check: PASSED

- Arquivos criados existem: `apps/api/src/auth/{jwt-verifier,auth.guard,decorators}.ts` e `apps/api/test/auth.http-spec.ts`.
- Commits presentes no histórico do branch: `98bd085`, `c4c4273`, `4652b4c`.
