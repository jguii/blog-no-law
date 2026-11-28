---
phase: quick-261128-f8e
plan: 01
subsystem: web/capa
tags: [capa, copy, tdd, ui-spec]
requires: []
provides:
  - "Capa (/) com o parágrafo do autor, verbatim"
  - "02-UI-SPEC.md alinhado ao texto novo"
affects: [apps/web/app/page.tsx, apps/web/app/page.test.tsx, .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - apps/web/app/page.test.tsx
    - apps/web/app/page.tsx
    - .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md
decisions:
  - "Texto novo ancora a história só na fundação em 2017 (coerente com D-05); PROJECT.md e CLAUDE.md ficam intactos"
metrics:
  duration: "~5 min"
  completed: 2026-11-28
status: complete
requirements: [UX-01]
commits: 3
plan_head_before: efbdbf19c7e24681d716a4b6efe2509a5741ad2a
plan_head_after: 56ebf5abedd7adef9d123f75bc51373e8be20fde
actuals:
  tokens: 1500
  tasks: 2
  commits: 3
---

# Quick 261128-f8e: parágrafo da capa com o texto do autor

Parágrafo da capa trocado por "Somos a No Law, um clã nascido no GTA San Andreas Multiplayer em 2017 que resiste até os dias de hoje para além do GTA. Este é o nosso canto para guardar as histórias, as fotos e os vídeos do grupo.", com teste RED antes do GREEN e o contrato UI-SPEC atualizado.

## TDD

- **RED:** `it('traz o parágrafo da UI-SPEC')` passou a exigir o texto novo. Rodado com `vitest --reporter=tap-flat`: 13 ok, 1 not ok (o alvo), exit 1. O classificador `gsd-tools check tdd-red-evidence` devolveu `RED_EVIDENCE_OK` (`target_test_failed`). Avaliação semântica: o alvo executou e falhou na asserção planejada (`toContain` do parágrafo novo), porque o page.tsx ainda tinha o texto antigo; nenhum erro de import, sintaxe ou fixture. Registro em `.planning/quick/261128-f8e-atualizar-o-par-grafo-da-capa-para-somos/red-evidence.json`. Commit 28c5724.
- **GREEN:** texto do `<p className="text-body max-w-prose">` trocado e reformatado pelo Prettier. Os 14 testes da capa passam; a suíte do web inteira (25 arquivos, 376 testes) fica verde. Commit 726b11c.
- **REFACTOR:** não necessário.

## Tarefas

| Tarefa | Commit | Arquivos |
| --- | --- | --- |
| 1 (RED) | 28c5724 | apps/web/app/page.test.tsx |
| 1 (GREEN) | 726b11c | apps/web/app/page.tsx |
| 2 | 56ebf5a | .planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md |

## Verificação

Gates da Task 1 e da Task 2 rodados e verdes: teste da capa, grep do texto novo em page.tsx/page.test.tsx/UI-SPEC, ausência do texto antigo, PROJECT.md intacto (frase da guarda D-05 mantida), `lint`, `typecheck`, `format:check`, `check:raw-html` (RAW_HTML_OK). PROJECT.md, CLAUDE.md, sketches, `capa.feature.md` e `capa.spec.ts` sem diff.

## Deviations from Plan

None - plan executed exactly as written.

## Known Stubs

None.

## Self-Check: PASSED

Arquivos e commits 28c5724, 726b11c e 56ebf5a conferidos no histórico da branch `gsd/phase-02-identidade-visual-no-law`.
