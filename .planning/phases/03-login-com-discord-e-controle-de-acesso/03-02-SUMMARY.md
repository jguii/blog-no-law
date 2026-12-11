---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 02
subsystem: database
tags: [postgres, prisma, rls, triggers, zod, identidade, supabase]

requires:
  - phase: 01-esqueleto-no-ar-com-testes-e-ci
    provides: baseline do banco (papel app_api, RLS, revoke de anon/authenticated/service_role), prepare-test-db e verify-db-security
provides:
  - "Migration 20261205120000_identidade com profiles, profile_handles, discord_roles, role_changes e sync_state"
  - "Trigger do último admin (advisory lock + 23514 ultimo_admin) e histórico role_changes só de inserção, até para o dono"
  - "Modelos Prisma Profile, ProfileHandle, DiscordRole, RoleChange, SyncState (diff vazio contra o banco migrado)"
  - "Contratos compartilhados @blog/shared/auth e @blog/shared/perfil"
affects: [03-01, 03-03, 03-05, 03-06, 03-07, 03-08, 03-09, 03-10]

requires_note: "wave 1, sem dependências; 03-01 (guard JWT) e 03-04 (scripts Discord/Supabase) rodam em paralelo"

actuals:
  tokens: 13000
  tasks: 3
  commits: 6
plan_head_before: dd91c377663e3239f7694c04410f113a3da6b409
plan_head_after: e61c73f623c0f3f8c0311da88dad253fe415f2b8

tech-stack:
  added: []
  patterns:
    - "Invariantes críticas no próprio Postgres: trigger + advisory lock transacional (último admin) e trigger BEFORE UPDATE/DELETE/TRUNCATE (histórico só de inserção)"
    - "Grants por coluna ao app_api: o que não pode mudar (discord_id, auth_user_id) simplesmente não recebe UPDATE"
    - "Contrato compartilhado preso aos CHECKs do banco por teste de integração (pg_get_constraintdef contém HANDLE_PATTERN e PAPEIS)"

key-files:
  created:
    - apps/api/prisma/migrations/20261205120000_identidade/migration.sql
    - apps/api/test/identidade-db.int-spec.ts
    - packages/shared/src/auth.ts
    - packages/shared/src/auth.test.ts
    - packages/shared/src/perfil.ts
    - packages/shared/src/perfil.test.ts
  modified:
    - apps/api/prisma/schema.prisma
    - apps/api/test/rls.int-spec.ts
    - apps/api/scripts/verify-db-security.mjs

key-decisions:
  - "FKs de profile_handles e role_changes com ON DELETE/UPDATE RESTRICT (no schema Prisma, onDelete/onUpdate: Restrict): o SET NULL padrão do Prisma para relação opcional dispararia UPDATE em role_changes e bateria no trigger de só inserção"
  - "updated_at declarado @default(now()) @updatedAt no Prisma, para o DEFAULT now() do SQL não aparecer como drift no migrate diff"
  - "Índices únicos criados como CREATE UNIQUE INDEX *_key (mesmo nome e forma que o Prisma gera), e discord_role_ids com DEFAULT ARRAY[]::text[]"
  - "podePublicar e temPerfilPublico recebem objeto { role, clanMember, publishBlocked } (assinatura do RESEARCH); respostas de sessão usam os nomes em português (papel, membro)"

requirements-completed: [AUTH-05, AUTH-06, SEC-01]

duration: 40min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 02: Modelo de identidade no banco e contratos compartilhados Summary

**Cinco tabelas de identidade com RLS, histórico de papéis só de inserção e último admin protegido por trigger com advisory lock, mais os contratos Zod de papel, sessão, handle, nome e avatar presos aos CHECKs do banco.**

## Performance

- **Duration:** ~40 min
- **Completed:** 2026-12-06
- **Tasks:** 3 (1 tracer, 2 auto, todas com TDD)
- **Files modified:** 9 (6 novos, 3 alterados)

## Accomplishments

- Migration `20261205120000_identidade`: `profiles`, `profile_handles`, `discord_roles`, `role_changes`, `sync_state`. Todas com RLS, `REVOKE ALL` de `anon`/`authenticated`/`service_role`, grants mínimos ao `app_api` e uma policy por comando concedido. Nenhuma coluna de e-mail (D-27); snowflakes como `text` com CHECK.
- `role_changes` só aceita `SELECT` e `INSERT` do `app_api`; triggers `BEFORE UPDATE OR DELETE` (por linha) e `BEFORE TRUNCATE` recusam com `role_changes_somente_insercao` até para o dono (D-11).
- Trigger `profiles_guarda_ultimo_admin`: toma `pg_advisory_xact_lock(hashtext('identidade:admins'))` e recusa com SQLSTATE 23514 / `ultimo_admin` qualquer UPDATE de `role` ou DELETE que deixaria zero admins (D-10, AUTH-05).
- `app_api` sem `UPDATE` em `profiles.discord_id` e `profiles.auth_user_id`; `publish_blocked` e `show_badge` nascem `false`; `profile_handles` guarda os handles antigos (D-08, D-15, D-20).
- Modelos Prisma das cinco tabelas; `prisma migrate diff` contra o banco migrado: "No difference detected".
- `verify-db-security.mjs` cobre as cinco tabelas novas em `PROTECTED_TABLES` e ganhou a checagem `app_api_role_changes_append_only`.
- `@blog/shared/auth` (`PAPEIS`, `papelSchema`, `podePublicar`, `temPerfilPublico`, `conferenciaSchema`, `perfilResumoSchema`, `meResponseSchema`, `sessaoResponseSchema`, `CODIGOS_ERRO`, `erroApiSchema`) e `@blog/shared/perfil` (`HANDLE_PATTERN`, `handleSchema`, `discordIdSchema`, `normalizarHandle`, `nomeExibido`, `avatarUrl`), com 67 casos novos em Vitest.

## Task Commits

1. **Task 1: Tracer, migration de identidade** - `f817309` (test, RED) e `1c26993` (feat)
2. **Task 2: Invariantes no banco** - `2d22f61` (test) e `e61c73f` (test: duas conexões da corrida abertas explicitamente). Sem commit `feat` próprio: ver "Deviations".
3. **Task 3: Contratos compartilhados** - `ae1147b` (test, RED) e `3152599` (feat)

**Plan metadata:** commit `docs(03-02)` com este SUMMARY (logo depois do último commit de tarefa).

## Files Created/Modified

- `apps/api/prisma/migrations/20261205120000_identidade/migration.sql` - tabelas, RLS, grants, policies, triggers e linha semente de `sync_state`
- `apps/api/prisma/schema.prisma` - modelos `Profile`, `ProfileHandle`, `DiscordRole`, `RoleChange`, `SyncState`
- `apps/api/test/rls.int-spec.ts` - 42501 para `anon`/`authenticated` nas 5 tabelas, grants zerados, escrita e leitura como `app_api`, linha semente
- `apps/api/test/identidade-db.int-spec.ts` - último admin (inclusive corrida com 2 conexões reais), só inserção, grants por coluna, sem e-mail, defaults, CHECKs e consistência com o contrato compartilhado
- `apps/api/scripts/verify-db-security.mjs` - tabelas novas e `app_api_role_changes_append_only`
- `packages/shared/src/{auth,perfil}.ts` e `*.test.ts` - contratos e testes

## Decisions Made

Ver `key-decisions` no frontmatter. Em resumo: FKs `RESTRICT` (para o `SET NULL` do Prisma não bater no trigger de só inserção), `@default(now()) @updatedAt` para evitar drift, nomes de índices e defaults iguais aos que o Prisma gera, assinatura por objeto em `podePublicar`/`temPerfilPublico`.

## Deviations from Plan

### Ambiente: o gate [BLOCKING] com Docker não pôde ser executado aqui

O ambiente deste agente não tem Docker (`/usr/bin/docker` é um link quebrado para o Docker Desktop, que não está rodando) nem Postgres instalado. Portanto **`docker compose -f compose.test.yaml up -d --wait && pnpm turbo run test:integration --filter=@blog/api` NÃO foi executado.** A tentativa de obter um Postgres real baixando o pacote de binários `@embedded-postgres/linux-x64` (fora do projeto, em diretório de rascunho) foi interrompida: o passo seguinte (rodar o script de hidratação do pacote baixado) foi negado pelo classificador de permissões, e não contornei a negativa.

O que foi feito no lugar (substitutos, não equivalentes ao gate do plano):

- **PGlite** (Postgres 17 em WASM, já presente no lockfile como dependência transitiva do Prisma), servido por socket na porta 54329 com os papéis `anon`/`authenticated`/`service_role` pré-criados:
  - `prisma migrate deploy` aplicou as três migrations (baseline, revoke_function_execute, identidade) pelo caminho do projeto. **OK**
  - `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma`: "No difference detected". **OK**
  - `verify-db-security.mjs` (modo admin): todas as linhas `PASS`, inclusive `app_api_role_changes_append_only`, e `DB_SECURITY_OK`. **OK**
  - `verify-db-security.mjs --as-app`: **FALHOU por limitação do PGlite**, que ignora o usuário da conexão (todo cliente vira `postgres`: `current_user=postgres`). Não é falha da migration; precisa ser rodado em Postgres de verdade.
  - Script de verificação em memória (PGlite, `SET LOCAL ROLE`): 42501 de `anon`/`authenticated` nas 5 tabelas; `app_api` insere e lê perfil e histórico; `sync_state` com 1 linha; último admin recusado (sozinho, e rebaixar o segundo de dois) e `DELETE` pelo dono recusado com `ultimo_admin`; `role_changes`: 42501 para `app_api` e `role_changes_somente_insercao` para o dono em UPDATE/DELETE/TRUNCATE; `UPDATE` de `discord_id`/`auth_user_id` 42501 e de `display_name` ok; todos os CHECKs com 23514; `pg_get_constraintdef` do handle e do role contém `HANDLE_PATTERN` e os 3 valores de `PAPEIS`. **OK**
  - `vitest` de `identidade-db.int-spec.ts` contra o PGlite com `adminDbUrl = appApiUrl` (só valida a mecânica do arquivo): 13 casos passam, 4 pulados; apareceram erros `unexpected commandComplete` do multiplexador do socket do PGlite no caminho de `SAVEPOINT`, que não ocorrem em Postgres normal.
- **Não validado em lugar nenhum:** a **corrida do último admin** com duas transações concorrentes reais (o multiplexador do PGlite não reproduz locks entre conexões) e a execução do `rls.int-spec.ts`/`identidade-db.int-spec.ts` completos como `app_api` real. O RED desta fase também não pôde ser provado por execução real (o banco não existe aqui; o erro observado foi `ECONNREFUSED`, que não é RED válido pelo critério do `tdd.md`). Os testes de integração foram escritos primeiro e commitados como `test(03-02)` antes do `feat(03-02)`, e a lógica foi conferida pelo script em PGlite, mas **o gate do plano precisa ser executado em uma máquina com Docker antes de considerar o plano verificado.**

Comando para fechar o gate:

```bash
docker compose -f compose.test.yaml up -d --wait && pnpm turbo run test:integration --filter=@blog/api
export MIGRATE_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54329/blog_test DATABASE_URL=postgresql://app_api:app_api_local_test@127.0.0.1:54329/blog_test ENV_FILE=/dev/null
node apps/api/scripts/verify-db-security.mjs | tail -n 1      # DB_SECURITY_OK
node apps/api/scripts/verify-db-security.mjs --as-app | tail -n 1   # APP_API_OK
MIGRATE_DATABASE_URL=$MIGRATE_DATABASE_URL pnpm --filter @blog/api exec prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
```

### Desvios menores

**1. [Task 2] Sem commit `feat(03-02)` próprio na Task 2**
- **Motivo:** a Task 1 já entregou todas as invariantes na migration (o plano prevê esse caso: "registrar no SUMMARY que a Task 1 já entregou as invariantes e manter o arquivo como guarda"). Não havia migration a corrigir, então não há `feat` para commitar. O critério "o `test` vem antes do `feat` desta tarefa" não se aplica literalmente; o `feat` correspondente é `1c26993`, que antecede o spec.
- **Commits:** `2d22f61`, `e61c73f`

**2. [Rule 1 - Bug de plano] Nomes dos parâmetros de `podePublicar`/`temPerfilPublico`**
- O plano descreve `clanMember`/`publishBlocked` sem fixar a assinatura; adotei o objeto `{ role, clanMember, publishBlocked }` do RESEARCH. Os consumidores (03-06 em diante) devem usar essa assinatura.

**Total deviations:** 1 de ambiente (gate com Docker não executado), 2 menores. **Impact:** o código e os testes estão completos e passam onde foram executáveis; a verificação em Postgres real (especialmente a corrida) fica pendente.

## Issues Encountered

- Sem Docker no ambiente do agente (detalhado acima).
- O worktree não tinha `node_modules`; foi preciso `pnpm install --offline --frozen-lockfile` (só pacotes já travados no lockfile, sem adicionar dependência), `prisma generate` e `pnpm --filter @blog/shared build` para typecheck/lint da API.

## Verificações executadas

- `pnpm --filter @blog/shared test` (77 casos, 3 arquivos), `build` (emite `dist/auth.js` e `dist/perfil.js`), `lint`, `typecheck`: verdes.
- `pnpm --filter @blog/api typecheck`, `lint` e `test` (unit, 18 casos): verdes.
- `prisma validate`/`format`: ok.
- Critérios de aceitação por grep: `ENABLE ROW LEVEL SECURITY` = 5 (>= 5); `email` = 0 na migration e no schema; `role_changes` no verificador = 4 (>= 2); `^model ` = 6 (>= 6); `ultimo_admin` no spec = 6, `role_changes_somente_insercao` = 4, `new pg.Client` = 3, `HANDLE_PATTERN` = 3.

## Known Stubs

Nenhum.

## Threat Flags

Nenhuma superfície nova além das cobertas por T-03-05 a T-03-08 (mitigadas: RLS e `REVOKE`, só inserção, trigger com advisory lock, grants por coluna).

## User Setup Required

None - nenhuma configuração de serviço externo.

## Next Phase Readiness

- O esquema e os contratos estão publicados para 03-05, 03-06, 03-07 e 03-08.
- **Pendente antes do merge/verificação da fase:** rodar o gate com Docker descrito acima (principalmente o caso da corrida do último admin e `verify-db-security.mjs --as-app`).

---
*Phase: 03-login-com-discord-e-controle-de-acesso*
*Completed: 2026-12-06*

## Self-Check: PASSED

- Arquivos criados existem (migration, `identidade-db.int-spec.ts`, `auth.ts`, `auth.test.ts`, `perfil.ts`, `perfil.test.ts`).
- Commits `f817309`, `1c26993`, `2d22f61`, `ae1147b`, `3152599` e `e61c73f` estão no ramo.
- Ressalva: a verificação com Postgres real (Docker) não foi executada; ver "Deviations from Plan".

## Verificação posterior com Postgres real (2026-12-11)

As ressalvas da execução (sem Docker) foram fechadas pelo orquestrador com o `compose.test.yaml` de pé:

- `pnpm exec turbo run test:integration --filter=@blog/api`: 3 arquivos, 54 testes verdes, inclusive a corrida do último admin com duas conexões reais e os specs rodando como `app_api`.
- `verify-db-security.mjs` contra `blog_test`: modo admin `DB_SECURITY_OK` (inclui `app_api_role_changes_append_only`); modo `--as-app` `APP_API_OK`.
- `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma`: "No difference detected".
