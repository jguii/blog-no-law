---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 21
subsystem: api
tags: [nestjs, discord, insignias, postgres]
requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-08: DiscordSyncService, AdminDiscordController, contratos @blog/shared/insignias"
provides:
  - "GET /admin/insignias e PUT /admin/insignias"
affects: [03-15]
actuals:
  tokens: 9000
  tasks: 1
  commits: 2
plan_head_before: 565138d75011577c565ef196746710241d4000f4
plan_head_after: c20f4c99f4a600031aa56474fceb57c195a62ad8
commits: 2
tech-stack:
  added: []
  patterns: ["UPDATE único com ANY($1) restrito a managed = false"]
key-files:
  created: []
  modified:
    - apps/api/src/identidade/admin-discord.controller.ts
    - apps/api/src/discord/discord-sync.service.ts
    - apps/api/src/discord/discord.client.spec.ts
    - apps/api/test/sincronizacao.int-spec.ts
key-decisions:
  - "A lógica fica em DiscordSyncService (listarInsignias/salvarInsignias); o controller só valida e responde"
  - "Empate de posição desempata por id para ordem estável"
requirements-completed: [AUTH-06]
status: complete
---

# Phase 03 Plan 21: Escolha de insígnias pelo admin Summary

GET e PUT /admin/insignias: lista de cargos não gerenciados por posição decrescente e gravação de `show_badge` num UPDATE único restrito a `managed = false`.

## Commits
- 98b78af test(03-21): casos de integração e de unidade (RED)
- c20f4c9 feat(03-21): rotas e serviço (GREEN)

## Deviations from Plan
Nenhuma no código. `discord.client.ts` não precisou mudar: os testes de `listarCargos` já passaram no RED (cobertura adicionada, sem mudança de comportamento). `DISCORD_MEMBER_ROLE_IDS` marca `daMembro`. O `PUT` com ID gerenciado/desconhecido o ignora porque o UPDATE só afeta linhas não gerenciadas e `ANY` não insere nada.

Ambiente (não é desvio de código): no worktree foi preciso rodar `prisma generate` (apps/api) e `pnpm build` em packages/shared; ambos geram arquivos ignorados pelo git.

## Verification
lint 0 warnings/0 erros, typecheck ok, unit 70/70, HTTP 54/54, integração 104/104 (sincronizacao.int-spec 16/16).

## Self-Check: PASSED
