---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 03
subsystem: testing
tags: [gotrue, supabase-auth, discord, playwright, e2e, pkce, docker, ci]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-01 (guard JWT, env vars) e 03-02 (migration de identidade, tabelas profiles/role_changes/sync_state)"
provides:
  - "Discord falso (OAuth + REST do bot + API de controle) e proxy de prefixo /auth/v1"
  - "gotrue.sh up|down ci|local: GoTrue real v2.199.0 por digest, chaves ES256 geradas a cada subida"
  - "auth-smoke.mjs imprime AUTH_HARNESS_OK (PKCE, JWT ES256, identidade discord de conta sem e-mail)"
  - "helpers E2E: resetIdentidade, tornarAdmin, perfilPorDiscordId, historicoDe, fecharBanco, novoUsuario, registrarUsuario, proximoLogin, definirCargosDoServidor, resetDiscordFalso e constantes de teste"
  - "Playwright (workers 1, globalSetup, proxy webServer, env da fase), job e2e da CI e scripts/e2e-local.sh"
affects: [03-09, 03-19, 03-20, 03-21, 03-22, 03-23, 03-24, 03-25]

actuals:
  tokens: 21000
  tasks: 3
  commits: 5

tech-stack:
  added: ["supabase/gotrue:v2.199.0 (container, digest fixado)", "mcr.microsoft.com/playwright:v1.65.1-noble (só no runner local)"]
  patterns:
    - "Auth real no E2E, Discord falso controlado por API HTTP por usuário (sem estado global entre testes)"
    - "Segredos do harness só em variáveis de ambiente exportadas, repassadas por -e NOME sem valor"
    - "Navegador do runner local num container, com PW_TEST_CONNECT_EXPOSE_NETWORK=<loopback>"

key-files:
  created:
    - apps/web/e2e/support/fake-discord.mjs
    - apps/web/e2e/support/auth-proxy.mjs
    - apps/web/e2e/support/gotrue.sh
    - apps/web/e2e/support/auth-smoke.mjs
    - apps/web/e2e/support/global-setup.ts
    - apps/web/e2e/support/db.ts
    - apps/web/e2e/support/discord.ts
    - apps/web/e2e/harness.spec.ts
    - scripts/e2e-harness.test.mjs
    - scripts/e2e-local.sh
  modified:
    - apps/web/playwright.config.ts
    - .github/workflows/ci.yml
    - .claude/CLAUDE.md
    - .planning/research/STACK.md

key-decisions:
  - "Porta do navegador do runner local em 3300 (configurável por E2E_NAVEGADOR_PORTA), porque a 3000 está ocupada por outro projeto na máquina"
  - "Discord falso responde ao /authorize só com usuário marcado em proximo-login (400 caso contrário), consumido uma única vez"

patterns-established:
  - "Todo E2E de login: resetDiscordFalso -> registrarUsuario -> proximoLogin -> navegar para /auth/v1/authorize com code_challenge"

requirements-completed: [AUTH-01, AUTH-03]

duration: 75min
completed: 2026-12-11
status: complete
plan_head_before: 7ef989d474f14dbb07b73d2866dbb969b7fa62d0
plan_head_after: 8b080599b5c0784c114fc8bb7fdc32a1ae7346f0
commits: 5
---

# Phase 3 Plan 03: Harness de auth do E2E Summary

**GoTrue real em container, Discord falso (OAuth e REST do bot) e proxy /auth/v1 ligados ao Playwright, à CI e a um runner local, com smoke que prova PKCE, JWT ES256 e a identidade discord de uma conta sem e-mail.**

## Performance

- **Duração:** ~75 min
- **Concluído:** 2026-12-11T15:39Z
- **Tarefas:** 3 (1 tracer, 1 auto, 1 doc)
- **Arquivos:** 14 (10 novos, 4 modificados)

## Accomplishments

- Tracer: `gotrue.sh up local` sobe o GoTrue real e o Discord falso; `auth-smoke.mjs` imprime `AUTH_HARNESS_OK` (ES256, `iss` `http://127.0.0.1:54321/auth/v1`, `aud` `authenticated`, identidade `discord` com o ID do falso, conta sem e-mail com `EMAIL_OPTIONAL=true`). Reexecutado ao fim das tarefas 1 e 2.
- 11 testes `node:test` do falso e do proxy (member 200/404 10007/500/lento, roles com @everyone, users 10013, 401 sem Bot token, Location sem reescrita).
- Playwright com `workers: 1`, `globalSetup` de saúde, proxy como webServer e env da fase; job `e2e` da CI com os passos `gotrue.sh up ci`, smoke e logs do GoTrue em falha.
- `bash scripts/e2e-local.sh` rodou a suíte inteira: 100 passaram, 12 puladas (puladas por desenho dos próprios specs), `E2E_LOCAL_OK`. `harness.spec.ts` verde nos dois projetos.
- CLAUDE.md e STACK.md registram o desvio do D-29 (2 linhas trocadas em cada).

## Task Commits

1. **Task 1 RED** - `f3060ee` (test)
2. **Task 1 GREEN (tracer)** - `c2f92bb` (feat)
3. **Task 2 RED** - `52f8874` (test)
4. **Task 2 GREEN** - `6f046cf` (feat)
5. **Task 3 (docs, exceção TDD prevista no plano)** - `8b08059` (docs)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Spec do navegador sem PKCE nunca recebe `?code=`**
- **Found during:** Task 2
- **Issue:** sem `code_challenge`, o GoTrue usa o fluxo implícito e devolve os tokens no fragmento (`#access_token`), então `waitForRequest(...callback?code=)` estourava o prazo.
- **Fix:** o `harness.spec.ts` agora gera verifier/challenge S256 e os envia em `/authorize`.
- **Files modified:** apps/web/e2e/harness.spec.ts
- **Committed in:** 6f046cf

**2. [Rule 3 - Blocking] Porta 3000 ocupada e porta aberta antes do servidor**
- **Found during:** Task 2
- **Issue:** o container `api-pedidos-api-1` (outro projeto) já publica a 3000, e o Docker abre a porta publicada antes do `run-server` responder (`socket hang up`).
- **Fix:** porta do host padrão 3300 (`E2E_NAVEGADOR_PORTA`) e espera pela linha `Listening on` nos logs em vez de testar a porta TCP. O container alheio não foi tocado.
- **Files modified:** scripts/e2e-local.sh
- **Committed in:** 6f046cf

**Total deviations:** 2 auto-fixed (1 bug, 1 bloqueio). **Impact:** nenhum escopo novo.

### Observação sobre o RED

Os dois REDs falham por módulo ausente (`ERR_MODULE_NOT_FOUND` no `node:test`; erro de tipo `TS2307` no build do web para o spec), não por asserção. É o formato que o plano pede (testes de arquivos que ainda não existem); o GREEN seguinte prova cada caso.

## Issues Encountered

- `pnpm run format:check` acusa 2 arquivos em `apps/web/.impeccable/` (ignorados pelo git, fora do escopo). Não corrigidos; ver abaixo.

## Deferred Issues

- `format:check` falha por arquivos gitignorados em `apps/web/.impeccable/{audit,critique}` (pré-existente, não causado por este plano). Lint, typecheck e `ci-gates.test.mjs` passam.
- A CI real (job `e2e` com `gotrue.sh up ci`, `--network host`) não foi executada aqui; só o modo `local` foi provado. O modo `ci` segue a mesma receita, com o Discord falso no host.

## Known Stubs

None.

## Threat Flags

None. Mitigações T-03-09 (chaves só em env, `git grep` de chave privada sai 1) e T-03-10 (digest `sha256:85c8...` conferido, 1 ocorrência) aplicadas.

## Acceptance Checks

- digest no `gotrue.sh` = 1; `EMAIL_OPTIONAL=true` = 1; `git grep` de chave privada: status 1.
- `workers: 1` = 1; `gotrue.sh up ci` = 1 e `auth-smoke.mjs` = 1 no `ci.yml`; `DISCORD_SYNC_ENABLED: 'false'` = 1.
- Commits `test(03-03)` anteriores aos `feat(03-03)` nas duas tarefas.
- `STACK_DOC_OK`; `Use the Supabase CLI` = 0 no CLAUDE.md.
- `node --test scripts/e2e-harness.test.mjs scripts/ci-gates.test.mjs`: 18 passam; `E2E_LOCAL_OK`; `AUTH_HARNESS_OK`.

## Next Phase Readiness

Os planos de tela (03-09 em diante) já têm GoTrue, Discord falso, helpers e runner. Para rodar: `bash scripts/e2e-local.sh [arquivo]`.

## Self-Check: PASSED

---
*Phase: 03-login-com-discord-e-controle-de-acesso*
*Completed: 2026-12-11*
