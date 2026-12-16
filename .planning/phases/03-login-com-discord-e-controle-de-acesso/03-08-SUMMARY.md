---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 08
subsystem: auth
tags: [nestjs, discord, sync, scheduler, prisma, identidade, auth-03, auth-06]

requires:
  - phase: 03-06
    provides: aplicarConferencia, SessaoService, DISCORD_CLIENT, externos-falsos
  - phase: 03-07
    provides: "@Papeis('admin'), RolesGuard"
  - phase: 03-18
    provides: cliente do Discord endurecido (mapeamento de falhas, prazo injetável)
provides:
  - "persistirConferencia: persistência única (campos, @ e histórico) usada pelo login e pela rotina"
  - "DiscordSyncService.sincronizarTudo(origem) com claim atômico em sync_state"
  - "DiscordSyncScheduler (1 h + 60 s após o boot, só com DISCORD_SYNC_ENABLED)"
  - "POST /admin/ressincronizar e GET /admin/sincronizacao"
  - "DiscordClient.listarCargos e contratos @blog/shared/insignias"
affects: [03-21, 03-24]

tech-stack:
  added: []
  patterns:
    - "Trava de rodada por UPDATE ... RETURNING em sync_state (lease de 15 min, 1 min entre pedidos do admin)"
    - "Upsert em lote de cargos por unnest, sem sobrescrever show_badge"

key-files:
  created:
    - packages/shared/src/insignias.ts
    - packages/shared/src/insignias.test.ts
    - apps/api/src/identidade/persistir-conferencia.ts
    - apps/api/src/discord/discord-sync.service.ts
    - apps/api/src/discord/discord-sync.scheduler.ts
    - apps/api/src/identidade/admin-discord.controller.ts
    - apps/api/test/sincronizacao.int-spec.ts
    - docs/bdd/sincronizacao.feature.md
  modified:
    - apps/api/src/discord/discord.client.ts
    - apps/api/src/identidade/sessao.service.ts
    - apps/api/src/app.module.ts
    - apps/api/test/support/externos-falsos.ts

key-decisions:
  - "Falha de motivo token/acesso (401/403) interrompe a rodada sem tocar no perfil corrente; as demais falhas só marcam last_check_failed_at e seguem"
  - "Status da rodada: ok sem falhas, parcial com algum conferido, falhou com zero conferidos; last_full_sync_at só avança em ok/parcial"
  - "ScheduleModule e scheduler só entram com DISCORD_SYNC_ENABLED e DATABASE_URL"

patterns-established:
  - "persistirConferencia recebe o perfil já travado (FOR UPDATE) e o papel novo do bootstrap só vem do login"

requirements-completed: [AUTH-03, AUTH-06]

duration: ~45min
completed: 2026-12-11
status: complete

actuals:
  tokens: 40000
  tasks: 2
  commits: 4
plan_head_before: db4fec9de5e5c2cebbb346186ee2feb4cb9b37ae
commits: 4
plan_head_after: c42dddea7571f02b861a2c27e18a6d915981a44e

coverage:
  - id: D1
    description: "Admin ressincroniza na hora: ex-membro perde o membro com linha membership por discord_sync, cargos relidos sem o @everyone e ocultos"
    requirement: AUTH-03
    verification:
      - kind: integration
        ref: "apps/api/test/sincronizacao.int-spec.ts (tracer)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Falha do Discord mantém o estado (parcial), 401 interrompe a rodada, falha nos cargos derruba a rodada, duas rodadas nunca juntas, 1 min do admin e lease de 15 min"
    requirement: AUTH-03
    verification:
      - kind: integration
        ref: "apps/api/test/sincronizacao.int-spec.ts (Task 2)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Rotina diária roda com conferência nula ou acima de 24 h, não roda com 2 h, isola exceções e só é registrada com DISCORD_SYNC_ENABLED"
    requirement: AUTH-06
    verification:
      - kind: integration
        ref: "apps/api/test/sincronizacao.int-spec.ts (rotina diária)"
        status: pass
    human_judgment: false
---

# Phase 03 Plan 08: Sincronização com o Discord Summary

**Rotina diária e botão Ressincronizar conferem todos os perfis pela mesma `persistirConferencia` do login e releem os cargos do servidor (nome, cor, posição) para `discord_roles`, com claim atômico em `sync_state` e fail-closed em qualquer falha do Discord.**

## TDD

- **RED 1 (`ac5c74e`):** BDD, contratos, rota de cargos no Discord falso e o tracer; o tracer falhou com 404 (rota inexistente). O teste de contrato do shared falhou por módulo ausente.
- **GREEN 1 (`eb39e7e`):** `listarCargos`, `persistirConferencia` extraída do login (sem mudar comportamento: os 21 casos do `sessao.int-spec.ts` seguem verdes), serviço, controller e contratos.
- **RED 2 (`64ba420`):** casos de falha parcial, 401, cargos, concorrência, lease e rotina. Só os 3 testes do scheduler falharam (módulo ausente); os demais já passavam porque a Task 1 já implementou a regra de falha e o claim (o plano os previa na Task 2).
- **GREEN 2 (`c42ddde`):** `DiscordSyncScheduler` e registro condicional no `AppModule`; correções de lint no teste.
- Sem REFACTOR separado.

## Verificação

- `@blog/shared`: lint, typecheck e 86 testes verdes.
- `@blog/api`: lint, typecheck, `test` (68), `test:http` (54), `test:integration` (98 em 6 arquivos) verdes; `format:check` verde.
- E2E não executado (conforme instrução).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Bloqueio] `DISCORD_SYNC_ENABLED` sem `DATABASE_URL`**
- O scheduler depende do Prisma (opcional no módulo). O registro exige as duas condições, para um app sem banco não ficar com rotina que nunca consegue rodar.
- **Commit:** `c42ddde`

**2. [Escolha] 401/403 não marca o perfil corrente**
- O plano diz que a rodada para "sem mexer em ninguém mais"; o perfil em que o bot foi recusado também fica intocado (sem `last_check_failed_at`), pois o problema é do bot, não da pessoa.

**3. [Escolha] Prazo do Discord (03-18)**
- Mantido (10 s, até 3 tentativas): numa rodada com Discord lento o pior caso por perfil é ~30 s; a rodada é sequencial e o lease de 15 min cobre rodadas normais para um clã pequeno. Reavaliar se o número de perfis crescer.

**Total:** 1 correção, 2 escolhas. **Impacto:** nenhum no escopo.

## Known Stubs

Nenhum. As rotas `GET/PUT /admin/insignias` e a tela ficam no 03-21 (contratos já prontos em `@blog/shared/insignias`).

## Notas para os próximos planos

- `DiscordClient` ganhou `listarCargos()`; qualquer fake do cliente em testes novos precisa implementá-lo.
- `externos-falsos.ts` expõe `servidorDiscord { cargos, falha }` para a rota de cargos.
- O teste de integração limpa `discord_roles` e `sync_state` em cada caso; outros arquivos que usem essas tabelas devem fazer o mesmo.
- Os testes usam o banco compartilhado; `docker compose up` dentro do worktree falha por porta ocupada (o contêiner da checkout principal já atende), e o `turbo run test:integration` funciona normalmente.

## Threat Flags

Nenhum novo. T-03-26 (falha nunca muda estado, 401/403 interrompem), T-03-27 (claim atômico, 1 min, `@Throttle` 10/min) e T-03-29 (logs só com contagens, IDs internos e motivo) cobertos; nenhum pacote novo (`@nestjs/schedule` já instalado no 03-01).

## Self-Check: PASSED

- Arquivos: os 8 criados e os 4 alterados existem; `grep -c "interval '15 minutes'"` = 1, `interval '1 minute'` = 1, `pg_try_advisory_lock` = 0, `guildMembers(`/`GUILD_MEMBERS` = 0, `docs/bdd/sincronizacao.feature.md` com 10 cenários.
- Commits: `ac5c74e`, `eb39e7e`, `64ba420`, `c42ddde` no histórico, com `test(03-08)` antes de cada `feat(03-08)`.
