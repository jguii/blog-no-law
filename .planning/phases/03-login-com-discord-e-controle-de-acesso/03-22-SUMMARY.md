---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 22
subsystem: auth
tags: [avatar, menu-conta, acessibilidade, teclado, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-10 (Avatar, MenuConta, ContaItens, e2e/conta.spec.ts)"
provides:
  - "iniciaisDe, mostraIniciais e o fallback de iniciais no Avatar (D-21)"
  - "fechaPorClique e fechaPorFoco: o menu da conta fecha com clique fora e quando o Tab sai dele (D-22)"
  - "components/menu-teclado.ts com escapeClosesMenu (sem importação circular)"
affects: [03-14, 03-23]

actuals:
  tokens: 9000
  tasks: 1
  commits: 2

key-files:
  created:
    - apps/web/components/conta/avatar.test.tsx
    - apps/web/components/menu-teclado.ts
  modified:
    - apps/web/components/conta/avatar.tsx
    - apps/web/components/conta/menu-conta.tsx
    - apps/web/components/conta/menu-conta.test.tsx
    - apps/web/components/mobile-menu.tsx
    - apps/web/e2e/conta.spec.ts

key-decisions:
  - "O fallback usa o estado `srcFalhou` (a URL que falhou) em vez de um booleano resetado em efeito: outra URL ganha nova chance sem setState em efeito (regra do lint)"
  - "Imagem que falha antes da hidratação é pega por um efeito que confere `complete && naturalWidth === 0`"

requirements-completed: [AUTH-01, AUTH-02]

duration: ~25min
completed: 2026-12-11
status: complete
commits: 2
plan_head_before: 11c872a0f0d448e5f8c663eb4dc20728ca39d99a
plan_head_after: 8e846e5613611080448e743bc5c1876acf40e9a0
---

# Phase 03 Plan 22: Avatar com iniciais e teclado do menu da conta Summary

**O avatar nunca vira buraco (iniciais no mesmo círculo sem `src` ou quando a CDN falha), o menu da conta fecha com Esc, clique fora e Tab para fora, e o header cabe em 768 e 1024px, logado e deslogado.**

## Accomplishments

- `iniciaisDe(nome, handle)`: primeira letra das duas primeiras palavras com letras; uma palavra, as duas primeiras letras; sem letras, as do `@` (`🐉 ★` com `dragao_1` dá `DR`). Maiúsculas, Unicode.
- `Avatar` (agora client): sem `src` renderiza as iniciais já no SSR; com `src`, o `<img alt="">` cai para as iniciais no `onError` (ou se já tinha falhado antes da hidratação). Círculo de tamanho fixo (`bg-secondary text-secondary-foreground`, `font-bold`), sem `style=`.
- `MenuConta`: clique fora (`pointerdown` no documento) e saída do foco por Tab (`onBlur` com `relatedTarget` fora) fecham o menu; Esc continua devolvendo o foco ao gatilho. Enter/Espaço abrem pelo botão nativo.
- Largura: o nome do gatilho já era `sr-only` abaixo de `lg`; ficou provado por E2E (768px: largura <= 1px; 1024px: visível) e sem rolagem lateral.
- Testes: unitário `@blog/web` 35 arquivos / 499 testes; lint e typecheck verdes. E2E `conta.spec.ts` (13 passaram, 13 pulados mobile), `avisos.spec.ts` (18 passaram, 8 pulados), `navegacao.spec.ts` (9 passaram, 5 pulados), todos com `E2E_LOCAL_OK`.

## Task Commits

1. Task 1 RED: `104718e` (test)
2. Task 1 GREEN: `8e846e5` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `escapeClosesMenu` movido para módulo próprio**
- **Found during:** Task 1
- **Issue:** `mobile-menu` e `menu-conta` se importavam mutuamente (nota do 03-10/03-11).
- **Fix:** nova `components/menu-teclado.ts`; `mobile-menu.tsx` importa de lá e re-exporta `escapeClosesMenu` (os testes e imports existentes continuam valendo). O `menu-conta.tsx` importa do módulo novo.
- **Files modified:** apps/web/components/menu-teclado.ts, apps/web/components/mobile-menu.tsx, apps/web/components/conta/menu-conta.tsx
- **Commit:** 8e846e5

**2. [Rule 2 - Missing] `handle` repassado ao `Avatar`**
- O fallback para o `@` precisa do handle: `menu-conta.tsx` ganhou `handleDe(sessao)` e o passa nos dois `Avatar`.

### Observações sobre o TDD

- RED de unidade confirmado (11 falhas). Os E2E novos foram escritos no RED, mas só rodados depois do GREEN (RED de E2E não executado, como no 03-10); todos passaram na primeira execução com o GREEN.
- Sem ambiente DOM (`environment: node`, sem testing-library): clique fora e Tab são cobertos por funções puras em unidade e pelo fluxo real no E2E.

## Known Stubs

Nenhum.

## Threat Flags

Nenhum novo. T-03-68 mitigado (E2E com `cdn.discordapp.com` abortado mostra as iniciais); T-03-69 mantido (`referrerPolicy="no-referrer"`); T-03-SC: nenhum pacote novo.

## Self-Check: PASSED

Arquivos criados existem; commits `104718e` e `8e846e5` estão no histórico da branch; `style=` = 0 em `avatar.tsx` e `menu-conta.tsx`.
