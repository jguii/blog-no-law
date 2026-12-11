---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 07
subsystem: auth
tags: [nestjs, roles, admin, prisma, identidade, auth-05, sec-01]

requires:
  - phase: 03-01
    provides: AuthGuard global, @Public, @CurrentAuth
  - phase: 03-02
    provides: trigger do último admin (23514), role_changes só de inserção, sync_state
  - phase: 03-06
    provides: SessaoService, MeController, paraMeResponse, externos-falsos
provides:
  - "RolesGuard global + @Papeis: papel lido do banco a cada requisição"
  - "GET /admin/pessoas, POST /admin/pessoas/:id/papel, POST /admin/pessoas/:id/publicacao, GET /admin/historico"
  - "@blog/shared/papeis: contratos do painel (query, pessoa, lista, mudança, bloqueio, histórico)"
affects: [03-08, 03-14, 03-15, 03-20, 03-24]

tech-stack:
  added: []
  patterns:
    - "Lock advisory identidade:admins no serviço + trigger no banco; 23514 vira 409 ultimo_admin"
    - "Lista e histórico por $queryRaw parametrizado com ILIKE escapado (ESCAPE '\\')"

key-files:
  created:
    - packages/shared/src/papeis.ts
    - packages/shared/src/papeis.test.ts
    - apps/api/src/auth/papeis.decorator.ts
    - apps/api/src/auth/roles.guard.ts
    - apps/api/src/identidade/papeis.service.ts
    - apps/api/src/identidade/admin-pessoas.controller.ts
    - apps/api/test/papeis.int-spec.ts
    - docs/bdd/papeis.feature.md
  modified:
    - apps/api/src/app.module.ts

key-decisions:
  - "RolesGuard é o segundo APP_GUARD; sem metadado @Papeis ou com @Public a rota passa; recusa sempre sem detalhe (403)"
  - "Rebaixamento simultâneo de dois admins: o perdedor recebe 409 (se já passou pelo guard) ou 403 (se chegou depois do COMMIT do outro); ambos deixam exatamente um admin"
  - "Papel igual ao atual e bloqueio igual ao atual respondem 200 sem escrever histórico"

patterns-established:
  - "request.perfil = { id, role } gravado pelo RolesGuard e usado como ator nas mutações"

requirements-completed: [AUTH-05, SEC-01]

duration: ~30min
completed: 2026-12-11
status: complete

actuals:
  tokens: 36000
  tasks: 2
  commits: 4
plan_head_before: 361c9ba133d0738eec5eabacd15338bdd73b511e
commits: 4
plan_head_after: 315e90a1ae5a29d5c50e4b8dedb0571fb7318a3c

coverage:
  - id: D1
    description: "Só admin (lido do banco por requisição) acessa /admin/*; moderador, membro e comum recebem 403, sem token 401; admin rebaixado perde o acesso na requisição seguinte"
    requirement: SEC-01
    verification:
      - kind: integration
        ref: "apps/api/test/papeis.int-spec.ts (tracer, 403 em todas as rotas, auto-rebaixamento)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Admin muda o papel de qualquer perfil com histórico na mesma transação; último admin protegido (409 ultimo_admin), inclusive sob corrida; 'membro' recusado (400)"
    requirement: AUTH-05
    verification:
      - kind: integration
        ref: "apps/api/test/papeis.int-spec.ts (último admin e auto-rebaixamento)"
        status: pass
      - kind: unit
        ref: "packages/shared/src/papeis.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Bloqueio de publicação (409 bloqueio_indisponivel para moderador/admin), lista com busca escapada, filtros e 50 por página, histórico paginado"
    requirement: AUTH-05
    verification:
      - kind: integration
        ref: "apps/api/test/papeis.int-spec.ts (bloqueio, lista, histórico)"
        status: pass
    human_judgment: false
---

# Phase 03 Plan 07: Controle de papéis na API Summary

**`RolesGuard` global lê o papel do banco a cada requisição e as rotas `/admin/*` listam pessoas, mudam papel, bloqueiam a publicação e mostram o histórico, com o último admin protegido por advisory lock e pelo trigger do banco.**

## Accomplishments

- `@blog/shared/papeis` com todos os contratos citados no plano; `papeis.test.ts` (4 casos).
- `RolesGuard` + `@Papeis('admin')` no `AdminPessoasController`; o token nunca decide o papel.
- `PapeisService`: `mudarPapel` (lock `identidade:admins`, alvo `FOR UPDATE`, contagem de admins, 23514 mapeado para 409), `definirBloqueio`, `listarPessoas` (ILIKE com `ESCAPE`, filtros, ordenação, 50 por página, `ultimaConferenciaGeral`), `historico` (LIMIT 51).
- `docs/bdd/papeis.feature.md` com 11 cenários; `papeis.int-spec.ts` com 13 casos, 3 execuções seguidas verdes.
- Verificação: `test`, `test:http`, `lint`, `typecheck` e `test:integration` do `@blog/api` verdes; `@blog/shared` 81 testes verdes; prettier ok nos arquivos tocados.

## TDD

- **RED 1 (`8efe608`):** o tracer de integração falhou por asserção (404 em vez de 200, rota inexistente). `papeis.test.ts` falhou por módulo ausente (erro de carga), então a evidência semântica do RED 1 vem do tracer de integração.
- **GREEN 1 (`789b01d`):** contratos, guard, serviço mínimo, controller, módulo.
- **RED 2 (`a6564df`):** 12 casos falharam por asserção (500 no último admin, 404 nas rotas novas, filtros ignorados, paginação ausente).
- **GREEN 2 (`315e90a`):** regras completas. Sem REFACTOR separado.

## Deviations from Plan

**1. [Rule 1 - Bug de teste] Isolamento entre arquivos de integração**
- `papeis.int-spec.ts` deixava perfis e `sync_state.last_full_sync_at` preenchidos, quebrando `rls.int-spec.ts` e `identidade-db.int-spec.ts`. Fix: o `afterAll` trunca as tabelas e zera `last_full_sync_at`. Commits `789b01d` e `315e90a`.

**2. [Escolha de teste] Corrida de dois rebaixamentos**
- O resultado depende de quem passa pelo `RolesGuard` antes do COMMIT do outro: o perdedor recebe 409 ou 403. O teste aceita 200 + (403 ou 409) e exige exatamente um admin no banco. O caminho 409 `ultimo_admin` é coberto de forma determinística pelo caso do único admin.

**3. [Observação] Filtro `membro`/`comum`/`bloqueada`** consideram só `role = 'none'` (moderador e admin só aparecem nos seus filtros), conforme a UI-SPEC.

## Known Stubs

Nenhum.

## Threat Flags

Nenhum além do modelo de ameaças do plano (T-03-22 a T-03-25 mitigados).

## Self-Check: PASSED

Arquivos criados existem e os commits `8efe608`, `789b01d`, `a6564df`, `315e90a` estão no histórico.
