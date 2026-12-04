---
phase: quick-261130-vdt
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - apps/web/app/layout.test.tsx
  - apps/web/app/layout.tsx
  - apps/web/components/reading-page.test.tsx
  - apps/web/components/reading-page.tsx
  - apps/web/app/not-found.test.tsx
  - apps/web/app/not-found.tsx
  - docs/bdd/paginas-institucionais.feature.md
  - apps/web/e2e/paginas.spec.ts
  - .prettierignore
autonomous: true
requirements: [UX-01, UX-03]

estimate:
  tokens: 50000
  raw_tokens: 50000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "Em /sobre, /regras, /privacidade e na 404, o rodapé nunca termina acima do pé da janela: numa página curta ele fica no fim da tela, não no meio (body em coluna flex com min-h-dvh e main com flex-1)"
    - "No celular (390px) o card de leitura e o card da 404 ficam a 16px de cada borda; a partir de 768px, a 32px (px-4 md:px-8, escala da UI-SPEC)"
    - "Entre o header e o card, e entre o card e o rodapé, há 32px no celular e 64px a partir de 768px (py-8 md:py-16, escala da UI-SPEC)"
    - "O card de leitura continua com até 760px: o respiro fica num div em volta do article, não dentro dele"
    - "A capa (/) não muda: app/page.tsx e app/page.test.tsx iguais a a3bb1f6, o main não tem padding próprio e a seção da capa abre logo depois do main com as mesmas classes"
    - "Os testes unitários novos foram vistos falhando (RED, commit test) antes do código (GREEN, commit feat), e o cenário BDD novo vira E2E nos projetos chromium e mobile da CI"
    - "pnpm run format:check passa localmente (hoje falha por causa dos relatórios locais do Impeccable), então o pre-push volta a passar"
  artifacts:
    - path: apps/web/app/layout.tsx
      provides: "Casca com body em coluna flex da altura da janela e main que cresce"
      contains: "min-h-dvh"
    - path: apps/web/components/reading-page.tsx
      provides: "Card de leitura com respiro em volta, fora do article"
      contains: "md:py-16"
    - path: apps/web/app/not-found.tsx
      provides: "404 com o mesmo respiro em volta do card"
      contains: "md:py-16"
    - path: apps/web/app/layout.test.tsx
      provides: "Testes da casca (body flex, main flex-1 sem padding)"
      contains: "min-h-dvh"
    - path: apps/web/components/reading-page.test.tsx
      provides: "Teste do respiro do card de leitura"
      contains: "md:py-16"
    - path: apps/web/app/not-found.test.tsx
      provides: "Teste do respiro do card da 404"
      contains: "md:py-16"
    - path: docs/bdd/paginas-institucionais.feature.md
      provides: "Cenário BDD das páginas curtas"
      contains: "Páginas curtas respiram entre as faixas, com o rodapé no pé da tela"
    - path: apps/web/e2e/paginas.spec.ts
      provides: "E2E geométrico das páginas curtas (rodapé, respiro vertical e lateral)"
      contains: "Páginas curtas respiram entre as faixas, com o rodapé no pé da tela"
  key_links:
    - from: apps/web/app/layout.test.tsx
      to: apps/web/app/layout.tsx
      via: "renderToStaticMarkup do RootLayout + classes lidas da tag de abertura do body e do main"
      pattern: "min-h-dvh"
    - from: apps/web/components/reading-page.test.tsx
      to: apps/web/components/reading-page.tsx
      via: "a raiz do HTML é um div com px-4 py-8 md:px-8 md:py-16 seguido do article"
      pattern: "md:py-16"
    - from: apps/web/e2e/paginas.spec.ts
      to: docs/bdd/paginas-institucionais.feature.md
      via: "o nome do test() é o nome do cenário"
      pattern: "Páginas curtas respiram entre as faixas"
---

<objective>
Corrigir a casca das páginas curtas, achado P1 da crítica do Impeccable (`apps/web/.impeccable/critique/2026-12-01T01-27-20Z__app-page-tsx.md`, heurística 8): em Sobre, na 404 e em Regras/Privacidade no celular, o card cola no traço do header e do rodapé, encosta nas bordas em 390px (a UI-SPEC pede 16px laterais no celular) e o rodapé flutua no meio da tela.

Correção pedida pelo autor, sem interpretação:
- `apps/web/app/layout.tsx`: body com `min-h-dvh flex flex-col` e main com `flex-1`.
- `apps/web/components/reading-page.tsx` e `apps/web/app/not-found.tsx`: respiro em volta dos cards (`px-4 md:px-8`, `py-8 md:py-16`), da escala de espaçamento da `02-UI-SPEC.md` (md 16px, xl 32px, 3xl 64px).
- A capa (`apps/web/app/page.tsx`) não muda: o main não recebe padding (ele empurraria a capa); o respiro mora nos wrappers da leitura e da 404.
- Testes RED, depois GREEN (TDD obrigatório pelo `.claude/CLAUDE.md`).

Purpose: as páginas de leitura são a porta de entrada do clã ("Conheça o clã" leva ao Sobre) e o link que circula no Discord/WhatsApp abre no celular. Hoje a casca parece quebrada justamente ali.

Output: casca do layout com o rodapé no pé da tela, respiro em volta do card de leitura e da 404, testes unitários (RED e GREEN), cenário BDD com E2E geométrico para a CI e o `.prettierignore` ignorando o estado local do Impeccable.

Fora do escopo, de propósito:
- `apps/web/PRODUCT.md` e `apps/web/AGENTS.md` (não rastreados) e os outros achados da crítica no `STATE.md`: o orquestrador cuida deles no commit de docs. Nenhuma task faz `git add` desses arquivos; cada commit adiciona só os arquivos listados na task.
- `/status`, `/kit` e `app/global-error.tsx`: não estão no pedido. `/status` e `/kit` ganham o rodapé no pé da tela pela casca, mas continuam sem respiro lateral próprio; fica registrado no SUMMARY como observação para o orquestrador.
- O componente `Card` (`apps/web/components/ui/card.tsx`), o header, o rodapé e o `globals.css` não mudam.
</objective>

<execution_context>
@/home/jgui/Blog No Law/.claude/gsd-core/workflows/execute-plan.md
@/home/jgui/Blog No Law/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@.claude/CLAUDE.md
@apps/web/app/layout.tsx
@apps/web/app/layout.test.tsx
@apps/web/components/reading-page.tsx
@apps/web/components/reading-page.test.tsx
@apps/web/app/not-found.tsx
@apps/web/app/not-found.test.tsx
@apps/web/e2e/paginas.spec.ts
@docs/bdd/paginas-institucionais.feature.md

Trechos da `.planning/phases/02-identidade-visual-no-law/02-UI-SPEC.md` (Spacing Scale) que valem aqui:
- md 16px: padding lateral no celular. xl 32px: padding lateral no desktop. 3xl 64px: respiro do topo da capa no desktop.
- Container do site: padding lateral 32px (desktop) e 16px (celular). Card de leitura: largura máxima 760px, padding interno 48/24px (já no `CardContent`).

Baseline medida no planejamento (HEAD a3bb1f6, Node v26.13.1):
- `pnpm --dir apps/web exec vitest run --project unit app/layout.test.tsx components/reading-page.test.tsx app/not-found.test.tsx app/page.test.tsx`: 4 arquivos, 48 testes verdes, menos de 1 s. A suíte unit inteira do web (`pnpm --filter @blog/web test`): 25 arquivos, 376 testes verdes.
- `min-h-dvh`, `flex-1` e `md:py-16` aparecem 0 vez em layout.tsx, reading-page.tsx, not-found.tsx, nos três testes, no cenário BDD e no paginas.spec.ts. O atributo de estilo inline aparece 0 vez nos três arquivos de origem (deve continuar 0: a CSP do web é estática).
- `pnpm --filter @blog/web build` roda local em cerca de 11 s; todas as rotas ficam estáticas (○), menos `/status` (ƒ). Saídas: `apps/web/.next/server/app/{index,sobre,regras,privacidade,_not-found}.html` e o CSS em `apps/web/.next/static/chunks/*.css`.
- No HTML pré-renderizado de hoje: body sem atributos; main é `id="conteudo"` sem classe; em `index.html` o main abre direto na seção `aria-labelledby="titulo-capa"` com `relative overflow-x-clip bg-background pt-8 pb-6 md:pt-16 md:pb-12`; em `sobre.html` o main abre direto no article; em `_not-found.html` o main abre direto no Card (`rounded-md bg-card text-card-foreground dark:border dark:border-border light:shadow-folha mx-auto max-w-190`). `md:py-16` aparece 0 vez em index.html, sobre.html e _not-found.html.
- No CSS gerado, `.min-h-dvh{`, `.flex-1{` e `.md\:py-16{` aparecem 0 vez (nenhum arquivo usa essas classes ainda); `.md\:px-8{` e `.py-8{` já existem (header e rodapé).
- `pnpm run format:check` FALHA hoje: o Prettier acusa `apps/web/.impeccable/audit/2026-12-01T01-27-03Z__project.md` e `apps/web/.impeccable/critique/2026-12-01T01-27-20Z__app-page-tsx.md`. São estado local do Impeccable, ignorados pelo `.gitignore` aninhado deles, mas o Prettier só lê o `.gitignore` da raiz e o `.prettierignore`. Isso também derruba o pre-push (`.husky/pre-push` roda `pnpm run verify`, que começa por `format:check`). Na CI não acontece (os arquivos não estão no repo). Lint, typecheck e `check:raw-html` passam hoje.
- E2E: o Playwright roda só na CI (D-09). Local, o Chromium headless 1255 (o da versão 1.65.1) não abre (falta `libnspr4.so`) e o `docker` não está no PATH deste shell. `pnpm --dir apps/web exec playwright test --list e2e/paginas.spec.ts` funciona sem servidores (cerca de 2 s; hoje lista 8 testes, 4 por projeto).
- Fatos de layout conferidos: o link de atalho é `sr-only` (posição absoluta; fixa no foco) e o `body::before` do `globals.css` tem posição fixa, então nenhum dos dois vira item flex. O traço de pincel do header é um bloco no fluxo dentro do header; o do rodapé, dentro do footer.
</context>

<tasks>

<task type="tracer" tdd="true">
  <name>Task 1: Casca de ponta a ponta, body em coluna flex da altura da janela e main que cresce (rodapé no pé da tela)</name>
  <files>apps/web/app/layout.test.tsx, apps/web/app/layout.tsx</files>
  <precondition>O commit a3bb1f6 é ancestral do HEAD (`git merge-base --is-ancestor a3bb1f6 HEAD`): as guardas de git diff comparam com ele.</precondition>
  <behavior>
    - O body do RootLayout tem as classes `flex`, `flex-col` e `min-h-dvh`.
    - O main `id="conteudo"` tem a classe `flex-1` e nenhuma classe de padding (`p-`, `px-`, `py-`, `pt-`, `pb-`, `pl-`, `pr-`, `ps-`, `pe-`, com ou sem prefixo responsivo), para a capa não se mexer.
    - Continua existindo um único main com o filho da página dentro, o header antes dele e o rodapé depois (testes que já existem).
  </behavior>
  <action>
RED. Em `apps/web/app/layout.test.tsx`:
1. Crie o helper `classesDe(html, tag)`: acha a primeira tag de abertura de `tag` no HTML (o nome da tag seguido de espaço ou de `>`), lê o atributo `class` dela e devolve a lista de classes separadas por espaço em branco (lista vazia se não houver `class`).
2. No `describe('RootLayout: casca do clã')`, acrescente dois `it`:
   - `'estica o body numa coluna flex com pelo menos a altura da janela'`: filtre a lista fixa `['flex', 'flex-col', 'min-h-dvh']` pelas classes presentes em `classesDe(html, 'body')`, junte com espaço e compare com `'flex flex-col min-h-dvh'` (texto curto, o padrão do arquivo para o relatório TAP do RED ficar legível).
   - `'faz o main crescer até o rodapé (flex-1) sem padding próprio, para a capa não se mexer'`: `classesDe(html, 'main').includes('flex-1')` é `true`; e as classes do main que casam com a regex de padding `^(?:[a-z0-9]+:)*p[xytblrse]?-` (juntadas com espaço) dão `''`.
3. Ajuste o `it('tem um único <main id="conteudo"> com o filho da página')`: mantenha a contagem de 1 main e troque o `toContain` da string exata por `toMatch` com a regex que aceita atributos depois do id: o main `id="conteudo"`, seguido de qualquer coisa até o `>`, e logo depois `<p>conteudo-da-pagina</p>` e o fechamento do main.
4. Rode `pnpm --dir apps/web exec vitest run --project unit app/layout.test.tsx --reporter=tap-flat`: tem de sair com código diferente de 0, com os dois `it` novos em "not ok" e o resto "ok". Guarde a saída para o SUMMARY. Commit só do arquivo de teste: `test(quick-261130-vdt): casca exige body em coluna flex e main que cresce até o rodapé`.

GREEN. Em `apps/web/app/layout.tsx` (decisão do autor, literal):
- O body recebe `className="flex min-h-dvh flex-col"`.
- O main passa a ser `id="conteudo" className="flex-1"`, nesta ordem (o HTML pré-renderizado sai como `main id="conteudo" class="flex-1"`, que a verificação confere).
- Nada mais muda: `head`, atributos do `html`, link de atalho, `SiteHeader`, `SiteFooter`. Sem padding nem gap no body ou no main: a capa (`app/page.tsx`) controla o próprio respiro (`pt-8 pb-6 md:pt-16 md:pb-12` na seção e `px-4 md:px-8` dentro dela); padding no main a deslocaria. Nenhum atributo de estilo inline.
- Por que `min-h-dvh` e não `min-h-screen`: no celular a unidade dvh acompanha a barra de endereço do navegador, e o rodapé não fica escondido atrás dela.
- No comentário que abre o `RootLayout`, acrescente uma linha: o body é uma coluna flex de no mínimo a altura da janela e o main cresce (`flex-1`), então numa página curta o rodapé fica no pé da tela; o respiro de cada página fica com ela (a capa tem o seu; a leitura e a 404, o delas).
- Rode `pnpm --dir apps/web exec vitest run --project unit app/layout.test.tsx app/page.test.tsx` (verde) e depois `pnpm --filter @blog/web build`, conferindo no quadro de rotas que tudo continua estático (○) menos `/status`.
- Commit: `feat(quick-261130-vdt): rodapé no pé da tela nas páginas curtas (body em coluna flex, main flex-1)`, só com `apps/web/app/layout.tsx`.
  </action>
  <verify>
    <automated>pnpm --dir apps/web exec vitest run --project unit app/layout.test.tsx app/page.test.tsx && grep -qF 'className="flex min-h-dvh flex-col"' apps/web/app/layout.tsx && grep -qF 'id="conteudo" className="flex-1"' apps/web/app/layout.tsx && ! grep -vE '^\s*//' apps/web/app/layout.tsx | grep -q 'style=' && LOG="$(git log --format=%s -12)" && printf '%s\n' "$LOG" | grep -q '^test(quick-261130-vdt): ' && pnpm --filter @blog/web build && test "$(grep -oE 'body class="[^"]*"' apps/web/.next/server/app/sobre.html | tr ' "' '\n\n' | grep -xE 'flex|flex-col|min-h-dvh' | LC_ALL=C sort -u | tr '\n' ' ')" = 'flex flex-col min-h-dvh ' && grep -qF 'main id="conteudo" class="flex-1"' apps/web/.next/server/app/sobre.html && grep -qE 'main id="conteudo" class="flex-1">.section aria-labelledby="titulo-capa" class="relative overflow-x-clip bg-background pt-8 pb-6 md:pt-16 md:pb-12"' apps/web/.next/server/app/index.html && grep -qF '.min-h-dvh{' apps/web/.next/static/chunks/*.css && grep -qF '.flex-1{' apps/web/.next/static/chunks/*.css && git diff --quiet a3bb1f6 -- apps/web/app/page.tsx apps/web/app/page.test.tsx apps/web/app/globals.css apps/web/components/site-header.tsx apps/web/components/site-footer.tsx && pnpm exec prettier --check apps/web/app/layout.tsx apps/web/app/layout.test.tsx && echo TASK1_OK</automated>
  </verify>
  <done>Os dois testes novos foram vistos falhando (commit `test(...)`) e agora passam; o HTML pré-renderizado de `/sobre` tem o body com `flex flex-col min-h-dvh` e o main com `flex-1`; o CSS gerado tem `.min-h-dvh{` e `.flex-1{`; em `/` o main abre direto na seção da capa com as classes de sempre; capa, header, rodapé e globals.css iguais a a3bb1f6.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Respiro em volta do card de leitura e do card da 404 (px-4 md:px-8, py-8 md:py-16)</name>
  <files>apps/web/components/reading-page.test.tsx, apps/web/components/reading-page.tsx, apps/web/app/not-found.test.tsx, apps/web/app/not-found.tsx</files>
  <behavior>
    - ReadingPage: a raiz do HTML é um div com `px-4`, `py-8`, `md:px-8` e `md:py-16`, e o filho dele é o article; o article mantém `mx-auto` e `max-w-190` e não tem padding.
    - NotFound: a raiz do HTML é um div com as mesmas quatro classes, e o filho dele é o Card (`bg-card`, `mx-auto`, `max-w-190`) sem padding próprio.
  </behavior>
  <action>
RED.
1. Em `apps/web/components/reading-page.test.tsx`, crie um helper `classes(valor)` que separa um atributo `class` em lista (lista vazia para `undefined`) e acrescente ao `describe` existente:
   - `'dá respiro ao card: 16px nas laterais e 32px em cima e embaixo no celular, 32px e 64px a partir de 768px'`: case o HTML com a regex ancorada no início, um div com `class="..."` seguido imediatamente da abertura do article (`^<div class="([^"]*)"><article `); filtre a lista fixa `['md:px-8', 'md:py-16', 'px-4', 'py-8']` pelas classes do grupo 1, junte com espaço e compare com `'md:px-8 md:py-16 px-4 py-8'`.
   - `'deixa o respiro fora do article: o card continua com até 760px'`: as classes do article (lidas da tag de abertura do article) incluem `mx-auto` e `max-w-190`, e as que casam com a regex de padding `^(?:[a-z0-9]+:)*p[xytblrse]?-` dão `''`. Este `it` é guarda e pode passar já no RED.
2. Em `apps/web/app/not-found.test.tsx`, com o mesmo helper, acrescente `'dá respiro ao card da 404 na mesma escala das páginas de leitura'`: case o HTML com `^<div class="([^"]*)"><div class="([^"]*)">`; o grupo 1 tem as quatro classes do respiro (mesma comparação em texto curto); o grupo 2 inclui `bg-card`, `mx-auto` e `max-w-190` e não tem classe de padding.
3. Rode `pnpm --dir apps/web exec vitest run --project unit components/reading-page.test.tsx app/not-found.test.tsx --reporter=tap-flat`: tem de sair com código diferente de 0, com o `it` do respiro da leitura e o da 404 em "not ok". Guarde a saída para o SUMMARY. Commit só dos dois testes: `test(quick-261130-vdt): leitura e 404 exigem respiro em volta do card`.

GREEN (decisão do autor, literal: `px-4 md:px-8`, `py-8 md:py-16`, sem mudar a capa).
- `apps/web/components/reading-page.tsx`: envolva o article num div com `className="px-4 py-8 md:px-8 md:py-16"`. O article fica como está (`aria-labelledby={id}`, `className="mx-auto max-w-190"`), e o Card, a faixa de gradiente, o h1, o traço e o Prose também. Por que um div por fora e não padding no article: padding dentro do `max-w-190` encolheria o card para 696px no desktop, contra os 760px da UI-SPEC, e o E2E "Páginas de leitura cabem no celular" mede a largura do article. Acrescente ao comentário do componente: respiro de 16/32px nas laterais e 32/64px em cima e embaixo, da escala da UI-SPEC (o mesmo topo de 64px da capa no desktop), por fora do article.
- `apps/web/app/not-found.tsx`: envolva o Card num div com o mesmo `className="px-4 py-8 md:px-8 md:py-16"`. O Card mantém `className="mx-auto max-w-190"` e o CardContent, o h1, o texto e o CTA não mudam. Atualize o comentário: o card central ganha o mesmo respiro das páginas de leitura.
- Não toque em `components/ui/card.tsx`, `app/page.tsx`, `app/status/page.tsx`, `app/kit/page.tsx` nem `app/global-error.tsx`. Nenhum atributo de estilo inline.
- Rode `pnpm --dir apps/web exec vitest run --project unit components/reading-page.test.tsx app/not-found.test.tsx app/sobre/page.test.tsx app/regras/page.test.tsx app/privacidade/page.test.tsx` (verde) e `pnpm --filter @blog/web build`.
- Commit: `feat(quick-261130-vdt): respiro em volta dos cards de leitura e da 404`, só com `apps/web/components/reading-page.tsx` e `apps/web/app/not-found.tsx`.
  </action>
  <verify>
    <automated>pnpm --dir apps/web exec vitest run --project unit components/reading-page.test.tsx app/not-found.test.tsx app/sobre/page.test.tsx app/regras/page.test.tsx app/privacidade/page.test.tsx && grep -qF 'className="px-4 py-8 md:px-8 md:py-16"' apps/web/components/reading-page.tsx && grep -qF 'className="px-4 py-8 md:px-8 md:py-16"' apps/web/app/not-found.tsx && grep -qF 'className="mx-auto max-w-190"' apps/web/components/reading-page.tsx && ! grep -vhE '^\s*//' apps/web/components/reading-page.tsx apps/web/app/not-found.tsx | grep -q 'style=' && LOG="$(git log --format=%s -12)" && test "$(printf '%s\n' "$LOG" | grep -c '^test(quick-261130-vdt): ')" -ge 2 && pnpm --filter @blog/web build && test "$(grep -oE 'div class="[^"]*">.article aria-labelledby="titulo-sobre"' apps/web/.next/server/app/sobre.html | tr ' "' '\n\n' | grep -xE 'px-4|py-8|md:px-8|md:py-16' | LC_ALL=C sort -u | tr '\n' ' ')" = 'md:px-8 md:py-16 px-4 py-8 ' && test "$(grep -oE 'div class="[^"]*">.article aria-labelledby="titulo-regras"' apps/web/.next/server/app/regras.html | tr ' "' '\n\n' | grep -xE 'px-4|py-8|md:px-8|md:py-16' | LC_ALL=C sort -u | tr '\n' ' ')" = 'md:px-8 md:py-16 px-4 py-8 ' && test "$(grep -oE 'div class="[^"]*">.article aria-labelledby="titulo-privacidade"' apps/web/.next/server/app/privacidade.html | tr ' "' '\n\n' | grep -xE 'px-4|py-8|md:px-8|md:py-16' | LC_ALL=C sort -u | tr '\n' ' ')" = 'md:px-8 md:py-16 px-4 py-8 ' && test "$(grep -oE 'main id="conteudo" class="flex-1">.div class="[^"]*">.div class="rounded-md bg-card' apps/web/.next/server/app/_not-found.html | tr ' "' '\n\n' | grep -xE 'px-4|py-8|md:px-8|md:py-16' | LC_ALL=C sort -u | tr '\n' ' ')" = 'md:px-8 md:py-16 px-4 py-8 ' && grep -qF '.md\:py-16{' apps/web/.next/static/chunks/*.css && grep -qE 'main id="conteudo" class="flex-1">.section aria-labelledby="titulo-capa" class="relative overflow-x-clip bg-background pt-8 pb-6 md:pt-16 md:pb-12"' apps/web/.next/server/app/index.html && git diff --quiet a3bb1f6 -- apps/web/app/page.tsx apps/web/app/page.test.tsx apps/web/components/ui/card.tsx apps/web/app/status/page.tsx apps/web/app/kit/page.tsx apps/web/app/global-error.tsx && pnpm exec prettier --check apps/web/components/reading-page.tsx apps/web/components/reading-page.test.tsx apps/web/app/not-found.tsx apps/web/app/not-found.test.tsx && echo TASK2_OK</automated>
  </verify>
  <done>Os testes de respiro da leitura e da 404 foram vistos falhando (commit `test(...)`) e agora passam; no HTML pré-renderizado de `/sobre`, `/regras`, `/privacidade` e da 404 o card fica dentro de um div com `px-4 py-8 md:px-8 md:py-16`; o CSS gerado tem `.md\:py-16{`; em `/` o main continua abrindo direto na seção da capa, sem wrapper novo; os arquivos fora do escopo estão iguais a a3bb1f6.</done>
</task>

<task type="auto">
  <name>Task 3: Cenário BDD e E2E geométrico das páginas curtas, e o Prettier ignorando o estado local do Impeccable</name>
  <files>docs/bdd/paginas-institucionais.feature.md, apps/web/e2e/paginas.spec.ts, .prettierignore</files>
  <action>
1. BDD, em `docs/bdd/paginas-institucionais.feature.md`:
   - No cabeçalho, acrescente `apps/web/app/layout.test.tsx` e `apps/web/app/not-found.test.tsx` à lista de arquivos do `@unit`.
   - No fim do arquivo, depois de "Páginas de leitura cabem no celular", crie o cenário `## Cenário: Páginas curtas respiram entre as faixas, com o rodapé no pé da tela`, com `Tags: \`@unit\` \`@e2e\`` e os passos no formato dos outros cenários:
     - **Dado** que o visitante abre `/sobre`, `/regras`, `/privacidade` ou um endereço inexistente (`/nao-existe`, a 404 do clã)
     - **Quando** a página aparece no celular com a janela de 390px ou no desktop
     - **Então** o rodapé nunca termina acima do pé da janela: numa página curta ele fica no fim da tela, não no meio
     - **E** o card fica a pelo menos 32px do header e do rodapé no celular, e a 64px a partir de 768px
     - **E** o card fica a pelo menos 16px de cada borda da janela no celular, e a 32px a partir de 768px
     - **E** (`@unit`) o `main` não tem padding próprio, então a capa (`/`) continua com o respiro dela
   - Não mude o nome de nenhum cenário existente: cada nome é o nome de um `test()` do E2E.
2. E2E, em `apps/web/e2e/paginas.spec.ts`, depois do último teste:
   - Comentário curto: geometria do achado P1 da crítica do Impeccable (rodapé no meio da tela, card colado nas faixas e nas bordas); o projeto `mobile` mede em 390x844 e o `chromium` na janela padrão do Desktop Chrome.
   - Constantes: `PAGINAS_CURTAS` com `SOBRE.rota`, `REGRAS.rota`, `PRIVACIDADE.rota` e `'/nao-existe'`; `TOLERANCIA = 1` (pixel, para arredondamento de subpixel).
   - Helper `caixaDe(locator, nome)`: aguarda `boundingBox()` e lança `Error` com o nome se vier `null` (o TypeScript passa a ver a caixa como não nula, sem asserção não nula).
   - `test('@e2e Páginas curtas respiram entre as faixas, com o rodapé no pé da tela', async ({ page, isMobile }) => ...)`: para cada rota, se `isMobile`, `page.setViewportSize({ width: 390, height: 844 })`; depois `page.goto(rota)`. Meça `header` = `page.getByRole('banner')`, `card` = `page.locator('#conteudo .bg-card').first()` (o Card da leitura e o da 404 têm `bg-card`) e `rodape` = `page.getByRole('contentinfo')`, e leia `{ largura: window.innerWidth, altura: window.innerHeight }` com `page.evaluate`. Com `lateral` = 32 se a largura for de 768 ou mais, senão 16, e `vertical` = 64 se a largura for de 768 ou mais, senão 32, confira com `expect(valor, mensagem com a rota).toBeGreaterThanOrEqual(...)`:
     - o fim do rodapé (`y + height`) é pelo menos `altura - TOLERANCIA` (mensagem: rodapé no meio da tela);
     - topo do card menos o fim do header é pelo menos `vertical - TOLERANCIA` (card colado no header);
     - topo do rodapé menos o fim do card é pelo menos `vertical - TOLERANCIA` (card colado no rodapé);
     - `card.x` e `largura - (card.x + card.width)` são pelo menos `lateral - TOLERANCIA` (card encostado na borda).
   - O `boundingBox` é relativo à janela com a rolagem no topo (logo depois do `goto`), então numa página longa o fim do rodapé passa da altura da janela e a primeira conferência continua valendo.
   - Mantenha o estilo do arquivo: aspas simples, mensagens em pt-BR, nada de `test.only`.
3. `.prettierignore`: acrescente no fim uma linha de comentário (o estado local do Impeccable já é ignorado pelo `.gitignore` aninhado dele, mas o Prettier só lê o `.gitignore` da raiz) e a linha `**/.impeccable`. Sem isso o `pnpm run format:check` e o pre-push (`pnpm run verify`) falham na máquina do autor, como medido no planejamento.
4. Rode os gates da verificação. O E2E novo não roda local (Chromium sem `libnspr4.so`, `docker` fora do PATH): ele roda na CI do PR, nos projetos `chromium` e `mobile` (D-09). Registre isso no SUMMARY e confira a coleta com `playwright test --list`.
5. Commits: `test(quick-261130-vdt): cenário E2E das páginas curtas (rodapé no pé da tela e respiro do card)` com o `.feature.md` e o `paginas.spec.ts`; e `chore(quick-261130-vdt): Prettier ignora o estado local do Impeccable` com o `.prettierignore`.
  </action>
  <verify>
    <automated>grep -qF '## Cenário: Páginas curtas respiram entre as faixas, com o rodapé no pé da tela' docs/bdd/paginas-institucionais.feature.md && grep -qF 'apps/web/app/layout.test.tsx' docs/bdd/paginas-institucionais.feature.md && grep -qF "test('@e2e Páginas curtas respiram entre as faixas, com o rodapé no pé da tela'" apps/web/e2e/paginas.spec.ts && grep -qF "'/nao-existe'" apps/web/e2e/paginas.spec.ts && LISTA="$(pnpm --dir apps/web exec playwright test --list e2e/paginas.spec.ts)" && printf '%s\n' "$LISTA" | grep -F 'Páginas curtas respiram entre as faixas' | grep -qF '[chromium]' && printf '%s\n' "$LISTA" | grep -F 'Páginas curtas respiram entre as faixas' | grep -qF '[mobile]' && grep -qxF '**/.impeccable' .prettierignore && pnpm run format:check && pnpm run check:raw-html && pnpm --filter @blog/web lint && pnpm --filter @blog/web typecheck && pnpm --filter @blog/web test && echo TASK3_OK</automated>
  </verify>
  <done>O cenário BDD novo existe com o mesmo nome do `test()` do E2E; o Playwright coleta o teste nos dois projetos (2 entradas no `--list`); `pnpm run format:check`, `check:raw-html`, lint, typecheck e a suíte unit do web passam localmente; o SUMMARY registra que o E2E geométrico roda na CI do PR.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Nenhuma nova | Mudança só de apresentação (classes Tailwind no layout, na leitura e na 404), mais um teste E2E e uma linha no `.prettierignore`. Não há entrada de usuário, rota, rede nem dependência nova |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-Q261130-01 | Tampering | CSP estática do web (layout.tsx, reading-page.tsx, not-found.tsx) | low | mitigate | Só classes utilitárias; nenhum atributo de estilo inline (gates das Tasks 1 e 2 exigem contagem 0 nos três arquivos, baseline 0), então a CSP não precisa afrouxar `style-src` |
| T-Q261130-02 | Denial of service | Rotas estáticas na Vercel (free tier) | low | mitigate | O layout continua sem ler cookies nem cabeçalhos; os gates conferem o HTML pré-renderizado de `/`, `/sobre`, `/regras`, `/privacidade` e da 404 depois do `next build` (rota estática não vira função por requisição) |
| T-Q261130-03 | Repudiation | Histórico TDD | low | mitigate | Commits separados `test(...)` (RED) e `feat(...)` (GREEN) nas Tasks 1 e 2; os gates exigem os commits `test(quick-261130-vdt)` no log e a saída TAP do RED vai para o SUMMARY |
| T-Q261130-04 | Information disclosure | Relatórios locais do Impeccable (`apps/web/.impeccable/`) | low | mitigate | O `.prettierignore` só passa a ignorar a pasta; ela continua fora do Git pelo `.gitignore` aninhado e nenhuma task faz `git add` dela, nem de `apps/web/PRODUCT.md` ou `apps/web/AGENTS.md` |
| T-Q261130-SC | Tampering | npm/pip/cargo installs | low | accept | Nenhuma instalação de pacote: Tailwind, Vitest e Playwright já são dependências do @blog/web |
</threat_model>

<verification>
- Tasks 1 e 2: RED visto (saída TAP com os testes novos em "not ok" e commit `test(...)`) antes do GREEN (commit `feat(...)`).
- `pnpm --filter @blog/web build` gera HTML estático com o body em coluna flex `min-h-dvh`, main `flex-1` e os cards de leitura e da 404 dentro do div de respiro; o CSS gerado tem `.min-h-dvh{`, `.flex-1{` e `.md\:py-16{`.
- A capa não muda: `app/page.tsx` e `app/page.test.tsx` iguais a a3bb1f6, e no `index.html` o main abre direto na seção da capa com as classes de sempre (sem wrapper de respiro).
- `pnpm run format:check`, `pnpm run check:raw-html`, `pnpm --filter @blog/web lint`, `typecheck` e `test` verdes localmente.
- O E2E "Páginas curtas respiram entre as faixas, com o rodapé no pé da tela" é coletado nos projetos `chromium` e `mobile` e roda na CI do PR (D-09).
</verification>

<success_criteria>
- Em 390px, `/sobre`, `/regras`, `/privacidade` e a 404 mostram o card a 16px das bordas, com 32px de respiro até o header e o rodapé; a partir de 768px, 32px nas laterais e 64px em cima e embaixo.
- Numa página curta, o rodapé fica no pé da janela, não no meio.
- A capa fica visualmente igual.
- Suíte unit do web verde, com os testes novos; os gates das três tasks imprimem TASK1_OK, TASK2_OK e TASK3_OK.
</success_criteria>

<output>
Create `.planning/quick/261130-vdt-corrigir-casca-das-paginas-curtas/261130-vdt-SUMMARY.md` when done. Incluir: as saídas TAP do RED das Tasks 1 e 2; a observação de que `/status` e `/kit` ganharam o rodapé no pé da tela mas seguem sem respiro lateral próprio (candidatos a item pendente); e que o E2E novo roda só na CI do PR.
</output>
