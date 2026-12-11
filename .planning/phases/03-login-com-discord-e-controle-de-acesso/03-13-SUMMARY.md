---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 13
subsystem: identidade
tags: [perfil-publico, insignias, discord, redirect]
requires: [03-08, 03-10, 03-20]
provides: [GET /membros/:handle, "@blog/shared/membros", "/membros/@handle", gravarCargosNoBanco]
affects: [03-23]
key-files:
  created:
    - packages/shared/src/membros.ts
    - packages/shared/src/membros.test.ts
    - apps/api/src/identidade/membros.service.ts
    - apps/api/src/identidade/membros.controller.ts
    - apps/api/test/membros.int-spec.ts
    - apps/web/app/membros/[handle]/page.tsx
    - apps/web/app/membros/[handle]/page.test.tsx
    - apps/web/e2e/perfil.spec.ts
    - docs/bdd/perfil.feature.md
  modified:
    - apps/api/src/app.module.ts
    - apps/web/e2e/support/db.ts
decisions:
  - "Busca por profiles.handle primeiro; profile_handles só quando o @ não é atual (app_api não tem DELETE)"
  - "404 único { codigo: 'nao_encontrado' } para inexistente, oculto, @ antigo de oculto e @ fora do padrão"
status: complete
commits: 4
plan_head_before: 11c872a
plan_head_after: d846dc1
---

# Phase 3 Plan 13: Perfil público do membro Summary

`GET /membros/:handle` público (sem throttle por IP) e página `/membros/@handle` com nome, `@` e insígnias do cache do banco, 404 único para perfis ocultos e redirecionamento 308 de `@` antigo.

## Commits
- da08dd5 test: tracer RED (BDD, contrato, int, E2E)
- fdd4734 feat: perfil mínimo
- 1c10df5 test: RED da Task 2
- d846dc1 feat: movido/redirect

## Verificação
- shared 89 testes, web 493 testes, API integração 113 testes (flock), lint, typecheck e http verdes
- E2E perfil.spec.ts: 4 passed (chromium; mobile pulado) + E2E_LOCAL_OK; conta, login, harness e avisos (db.ts mudou) também passaram com E2E_LOCAL_OK

## Deviations from Plan
- Na Task 2, a maior parte dos casos (404 idêntico, moderador, ordem, maiúsculas) já passava com a implementação do tracer, que já cobria a regra de 404 e a ordem; o RED genuíno da Task 2 foi só o `@` antigo (API e página). Sem impacto no resultado.

## Known Stubs
None. A forma final (cor, selo, avatar 96px, "no blog desde", nota do dono) é do 03-23, conforme o plano.

## Self-Check: PASSED
