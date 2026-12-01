---
phase: quick-261130-vdt
plan: 01
subsystem: web
tags: [layout, tailwind, tdd, e2e, prettier]
status: complete
requirements: [UX-01, UX-03]
key-files:
  modified:
    - apps/web/app/layout.tsx
    - apps/web/app/layout.test.tsx
    - apps/web/components/reading-page.tsx
    - apps/web/components/reading-page.test.tsx
    - apps/web/app/not-found.tsx
    - apps/web/app/not-found.test.tsx
    - docs/bdd/paginas-institucionais.feature.md
    - apps/web/e2e/paginas.spec.ts
    - .prettierignore
decisions:
  - "Respiro em div por fora do article/Card (não padding no article), para o card manter 760px; main sem padding para a capa não se mexer"
actuals:
  tokens: 9000
  tasks: 3
  commits: 6
plan_head_before: 9753a188142e594da8697242deef1a990c7326ac
plan_head_after: 97409854b2c8324359c276c7253c034258606880
completed: 2026-11-30
---

# Quick 261130-vdt: Casca das páginas curtas

Body em coluna flex `min-h-dvh` com main `flex-1` (rodapé no pé da tela) e respiro `px-4 py-8 md:px-8 md:py-16` num div em volta do card de leitura e do card da 404, sem mexer na capa.

## Commits

| Task | Tipo | Hash | Descrição |
| ---- | ---- | ---- | --------- |
| 1 | test (RED) | 6931033 | casca exige body em coluna flex e main que cresce |
| 1 | feat (GREEN) | c64431c | body `flex min-h-dvh flex-col`, main `flex-1` |
| 2 | test (RED) | 905f75a | leitura e 404 exigem respiro em volta do card |
| 2 | feat (GREEN) | 9f8698d | div `px-4 py-8 md:px-8 md:py-16` em volta do article e do Card da 404 |
| 3 | test | c374e33 | cenário BDD + E2E geométrico das páginas curtas |
| 3 | chore | 9740985 | `.prettierignore` ignora `**/.impeccable` |

## RED (saídas TAP)

Task 1 (`vitest run --project unit app/layout.test.tsx --reporter=tap-flat`, código de saída 1):

```
not ok 5 - app/layout.test.tsx > RootLayout: casca do clã > estica o body numa coluna flex com pelo menos a altura da janela
not ok 6 - app/layout.test.tsx > RootLayout: casca do clã > faz o main crescer até o rodapé (flex-1) sem padding próprio, para a capa não se mexer
(os outros 23 testes: ok)
```

Task 2 (`components/reading-page.test.tsx app/not-found.test.tsx`):

```
not ok 6 - app/not-found.test.tsx > 404 com a identidade do clã > dá respiro ao card da 404 na mesma escala das páginas de leitura
not ok 13 - components/reading-page.test.tsx > ReadingPage (card de leitura do clã) > dá respiro ao card: 16px nas laterais e 32px em cima e embaixo no celular, 32px e 64px a partir de 768px
ok 14 - components/reading-page.test.tsx > ReadingPage (card de leitura do clã) > deixa o respiro fora do article: o card continua com até 760px   (guarda, passou já no RED, como previsto)
```

## Verificações executadas localmente

- Vitest unit (layout, page, reading-page, not-found, sobre, regras, privacidade): verde. Suíte unit do web inteira: 25 arquivos, 381 testes verdes (eram 376; +5 novos).
- `pnpm --filter @blog/web build` (duas vezes): rotas continuam estáticas, menos `/status`. HTML pré-renderizado conferido: body `flex min-h-dvh flex-col`, main `class="flex-1"`; `/sobre`, `/regras`, `/privacidade` e a 404 com o card dentro do div de respiro; `/` com o main abrindo direto na seção da capa com as classes de sempre; CSS gerado com `.min-h-dvh{`, `.flex-1{` e `.md\:py-16{`.
- `app/page.tsx`, `app/page.test.tsx`, `globals.css`, header, rodapé, `ui/card.tsx`, `status/page.tsx`, `kit/page.tsx` e `global-error.tsx` iguais a a3bb1f6; nenhum atributo de estilo inline nos arquivos alterados.
- `pnpm run format:check` (agora passa), `check:raw-html`, `lint` e `typecheck` do web: verdes.
- `playwright test --list e2e/paginas.spec.ts`: o teste novo é coletado em `[chromium]` e `[mobile]`.

## NAO executado localmente

- O E2E geométrico novo ("Páginas curtas respiram entre as faixas, com o rodapé no pé da tela") só foi listado, não executado: o Chromium do Playwright não abre neste ambiente (falta `libnspr4.so`) e o E2E roda só na CI do PR (D-09), nos projetos `chromium` e `mobile`. As tolerâncias e a geometria nunca foram vistas passando num navegador; se a CI acusar, ajustar o teste ou as classes.

## Deviations from Plan

None - plano executado como escrito. Observações menores:
- O Prettier quebrou `<main id="conteudo" className="flex-1">` em várias linhas; os greps do plano continuam casando (e o HTML renderizado é o esperado).
- O ledger de commits (`gsd-plan-head-before-quick-261130-vdt`) foi criado logo depois do primeiro commit de teste, apontando para o pai dele (9753a18, HEAD antes de qualquer commit deste plano); a contagem de 6 commits é a medida.

## Observações para o orquestrador

- `/status` e `/kit` ganharam o rodapé no pé da tela pela casca, mas continuam sem respiro lateral próprio: candidatos a item pendente.
- `apps/web/PRODUCT.md` e `apps/web/AGENTS.md` seguem não rastreados (não foram adicionados).

## Known Stubs

Nenhum.

## Threat Flags

Nenhum.

## Self-Check: PASSED

Commits 6931033, c64431c, 905f75a, 9f8698d, c374e33, 9740985 presentes na branch; arquivos listados existem.
