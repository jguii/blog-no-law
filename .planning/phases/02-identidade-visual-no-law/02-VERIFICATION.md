---
phase: 02-identidade-visual-no-law
verified: 2026-11-28T13:30:00Z
status: human_needed
score: 5/5 critérios do roadmap verificados (e 7/7 requisitos satisfeitos); 4 itens humanos pendentes por desenho
covered_files:
  - ".planning/phases/02-identidade-visual-no-law/02-01-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-01-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-02-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-02-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-03-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-03-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-04-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-04-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-05-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-05-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-06-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-06-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-07-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-07-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-08-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-08-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-09-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-09-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-10-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-10-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-11-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-11-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-12-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-12-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-13-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-13-SUMMARY.md"
  - ".planning/phases/02-identidade-visual-no-law/02-14-PLAN.md"
  - ".planning/phases/02-identidade-visual-no-law/02-14-SUMMARY.md"
  - "apps/web/app/globals.css"
  - "apps/web/app/layout.tsx"
  - "apps/web/app/page.tsx"
  - "apps/web/e2e/identidade.spec.ts"
  - "apps/web/lib/site.ts"
  - "apps/web/lib/theme.ts"
  - "apps/web/lib/tokens.ts"
  - "scripts/verify-remote-web.sh"
covered_digest: "v4:sha256:ed8e97ad4135ed270668e4094f7e19d7dd0042fed47fe137301282955afc3f70"
behavior_unverified: 0
overrides_applied: 0
advisory:
  - finding: "CSP v1 com 'unsafe-inline' em script-src (WR-02 do 02-REVIEW.md) adiada para a Fase 4"
    category: security
    reason: "Hoje o site só renderiza texto estático; vira risco real quando chegar conteúdo de usuário. Está registrada em STATE.md (Blockers/Concerns, Fase 4), mas nenhum teste ou gate impede o esquecimento."
    evidence_status: "dívida aceita e documentada; fora do escopo do objetivo da Fase 2"
  - finding: "Correções do code review (c72230c..2bcc453) alteraram o menu móvel (rótulo fixo 'Menu'), o global-error e o ThemeToggle depois do último E2E verde"
    category: other
    reason: "Os E2E correspondentes foram atualizados (navegacao.spec.ts usa name 'Menu'), mas o Playwright não roda neste WSL; a primeira execução real será a CI do PR final da fase."
    evidence_status: "unitários 376/376 verdes e typecheck verde localmente; E2E pendente na CI do PR final"
human_verification:
  - test: "Colar o link https://blog-no-law.vercel.app no Discord e no WhatsApp"
    expected: "Aparece o preview com a imagem 1200x630 do clã (dragões + slogan) e o título 'Blog No Law'"
    why_human: "Os metadados og:*/twitter:* e a imagem estão corretos em produção (verificado por curl), mas só os crawlers reais do Discord e do WhatsApp provam o desenho do preview (cache, recorte, tamanho)"
  - test: "Abrir o site num celular real nos temas escuro e claro: capa, Sobre/Regras/Privacidade e o menu ☰"
    expected: "Tudo legível e confortável; o texto sobre a textura do pergaminho e perto das pétalas continua legível"
    why_human: "O axe não avalia contraste sobre imagem ou gradiente, e o toque/conforto em celular real não é automatizável"
  - test: "O autor lê e aprova os textos de Sobre, Regras e Privacidade e o recorte do emblema (D-01, plano 02-12)"
    expected: "Aprovação explícita do autor; o texto definitivo do Sobre segue como pendência em STATE.md"
    why_human: "Aprovação de conteúdo e de ativos de marca é decisão do autor"
  - test: "Abrir o site num navegador sem suporte a favicon SVG (ou forçar /favicon.ico)"
    expected: "A aba mostra o favicon.ico dos dragões (16x16 e 32x32)"
    why_human: "O arquivo existe e responde 200 image/vnd.microsoft.icon em produção, mas o que a aba exibe só se vê no navegador"
---

# Fase 2: Identidade visual No Law — Relatório de Verificação

**Objetivo da fase:** As a visitante do blog, I want to navegar por um site com a cara do clã No Law (logo, paleta, tema claro e escuro) no celular e no desktop, so that o blog seja reconhecido como a casa do clã antes mesmo dos primeiros posts.
**Verificado em:** 2026-11-28T13:30:00Z
**Status:** human_needed
**Re-verificação:** Não, verificação inicial

## Alcance do Objetivo

A verificação partiu da hipótese de que a meta não foi cumprida e tentou refutá-la contra o código e contra a produção (https://blog-no-law.vercel.app), sem confiar nos SUMMARY. Nenhuma refutação encontrou falha: os 5 critérios do roadmap têm evidência independente. Restam apenas os 4 itens que o plano declarou, de propósito, como conferência humana de fim de fase (`workflow.human_verify_mode = end-of-phase`).

### Verdades Observáveis (critérios do ROADMAP, o contrato)

| # | Verdade | Status | Evidência |
|---|---------|--------|-----------|
| 1 | O autor comparou mockups de direções alternativas e a direção escolhida ficou registrada antes de qualquer tela real | ✓ VERIFICADO | `.planning/sketches/WRAP-UP-SUMMARY.md` (commit f7307ae, 2026-11-27 01:56) registra a direção "Síntese (B+A+C)" escolhida pelo autor entre 3 direções, com `001-direcoes-visuais/` e `MANIFEST.md`. `git merge-base --is-ancestor f7307ae ddddc12` (primeiro commit de tela, `feat(02-01)`, 22:39) retorna sucesso, e também f7307ae é ancestral de `origin/main`. |
| 2a | Visitante vê a logo (dragões + "No Law") no header e o favicon na aba | ✓ VERIFICADO | `site-header.tsx` renderiza `DragonMark` + texto `No Law` num link para `/`. Em produção o `<head>` tem `rel=icon` para `/favicon.ico`, `/icon.svg` (image/svg+xml), `/icon1.png` e `apple-touch-icon` 180x180; todos respondem 200 com o tipo certo. |
| 2b | Ao compartilhar o link aparece a imagem padrão de preview com a logo | ✓ VERIFICADO (metadados); preview real é item humano | `og:image` absoluto `https://blog-no-law.vercel.app/opengraph-image.jpg?...` responde 200 `image/jpeg`; arquivo é JPEG 1200x630; `og:title`="Blog No Law", `og:image:width/height`, `twitter:card=summary_large_image` presentes. |
| 2c | Alterna entre claro e escuro e a escolha persiste entre visitas | ✓ VERIFICADO | `lib/theme.ts` (`THEME_KEY='nl-theme'`, allowlist `resolveTheme`, `THEME_INIT_SCRIPT` no `<head>` antes da pintura), `theme-toggle.tsx` grava no `localStorage`; `<html data-theme="dark">` no SSR de produção. `e2e/tema.spec.ts` passou na CI (run 46146314977: e2e 95 passed / 11 skipped). Persistência é comportamento de runtime, coberta por E2E real, não só por presença de símbolo. |
| 3 | Sobre, Regras e Privacidade legíveis, layout adaptável, sem rolagem horizontal | ✓ VERIFICADO | Produção: `/sobre`, `/regras`, `/privacidade` 200, cada uma com exatamente um `h1`. Conteúdo real em `lib/conteudo.ts` (renderizado como texto JSX, sem HTML bruto) dentro de `ReadingPage` (card de até 760px). `e2e/identidade.spec.ts` confere `scrollWidth <= innerWidth` em 320/375/412 px nos dois temas em todas as rotas (projeto `mobile`, Pixel 7) e passou na CI. |
| 4 | Página de referência do kit mostra componentes e tokens; os dois temas atingem AA | ✓ VERIFICADO | `/kit` em produção (200, noindex) com seções Cores, Tipografia, Espaçamento, Botões, Link em texto, Card, Item de menu, Menu sanduíche, Botão de tema, Ornamentos. `lib/tokens.ts` + `contrast.test.ts` travam o hex de `globals.css` contra `tokens.ts` e provam razões AA por par nos escopos light/dark/faixa; rodei `pnpm test` do web: 25 arquivos, 376 testes verdes. axe com zero violações nos dois temas em 7 rotas (CI). |
| 5 | Testes passam na CI (Vitest + Playwright/axe nos dois temas e celular) e o shell está no ar | ✓ VERIFICADO | `gh run view 46146314977`: test-api, lint, typecheck, docker-build, secrets, postgrest-anon, e2e, test-web e `ci-ok` todos verdes; log do e2e: 95 passed, 11 skipped (os skips são `test.skip(!isMobile)`/`isMobile` por desenho, nos projetos errados). Merge 69906f2 é ancestral de `origin/main`. `/status` em produção mostra `Commit 69906f213ee1...` (o da main) e `Banco up`. Rodei `scripts/verify-remote-web.sh https://blog-no-law.vercel.app` agora: `REMOTE_WEB_OK`. |

**Pontuação:** 5/5 verdades verificadas; 0 comportamentais sem verificação.

### Truths do PLAN 02-09 (adicionais)

| Truth | Status | Evidência |
|-------|--------|-----------|
| axe zero violações, um `h1`, header e rodapé em 7 rotas x 2 temas | ✓ VERIFICADO | `identidade.spec.ts` (14 casos x 2 projetos), verde na CI; h1 único conferido por curl em produção nas 7 rotas |
| Sem violação de CSP no console | ✓ VERIFICADO | teste `securitypolicyviolation` em `identidade.spec.ts`, verde na CI; CSP real em produção sem `unsafe-eval` |
| `og:image` absoluto respondendo `image/jpeg`, CSP, `X-Frame-Options`, noindex em `/kit` e `/status` | ✓ VERIFICADO | curl em produção: `x-frame-options: DENY`, `frame-ancestors 'none'`, `x-content-type-options: nosniff`, `referrer-policy`, `x-robots-tag: noindex, nofollow` em `/kit` e `/status` |
| Preview no Discord/WhatsApp; favicon.ico em navegador; celular real; aprovação do autor | ? HUMANO | tags `verification: backstop`; ver Verificação Humana |

### Artefatos Requeridos

| Artefato | Esperado | Status | Detalhes |
|----------|----------|--------|----------|
| `apps/web/app/layout.tsx` | Shell com tema escuro SSR, script anti-flash, header/footer | ✓ VERIFICADO | `data-theme="dark"`, `lang="pt-BR"`, link "Pular para o conteúdo", `SiteHeader`/`SiteFooter`; ligado em toda rota |
| `apps/web/app/globals.css` + `lib/tokens.ts` | Tokens do clã, claro e escuro | ✓ VERIFICADO | Contrato travado por `contrast.test.ts` |
| `apps/web/components/ui/button.tsx`, `card.tsx`, `components.json` | Kit base Tailwind + shadcn/ui | ✓ VERIFICADO | CVA com variantes usando só tokens; adaptado à mão do registro shadcn (D-23), `components.json` presente; usado em capa, páginas e `/kit` |
| `apps/web/app/{sobre,regras,privacidade}/page.tsx` + `lib/conteudo.ts` | Páginas institucionais | ✓ VERIFICADO | Conteúdo real (Sobre curto, escrito pelo autor; Regras em 4 grupos; Privacidade em 2 seções) |
| `app/icon.svg`, `favicon.ico`, `icon1.png`, `apple-icon.png`, `opengraph-image.jpg`, `public/brand/*` | Ícones e preview | ✓ VERIFICADO | Tamanhos conferidos com `file`: ICO 16+32, PNG 180 e 32, JPG 1200x630, emblema 600x600, banner 1500x500 |
| `app/kit/page.tsx`, `app/not-found.tsx`, `app/global-error.tsx` | Referência do kit e telas de erro | ✓ VERIFICADO | 404 em produção com `h1` "Página não encontrada" e status 404 |
| `scripts/verify-remote-web.sh` (+ teste) | Prova HTTPS da identidade | ✓ VERIFICADO | Executado contra produção: `REMOTE_WEB_OK` |
| `apps/web/e2e/identidade.spec.ts` + `docs/bdd/*.feature.md` | E2E transversal e BDD | ✓ VERIFICADO | Substantivo (axe, rolagem, CSP); 9 arquivos de BDD em `docs/bdd/` |

### Verificação de Ligações (key links)

| De | Para | Via | Status | Detalhes |
|----|------|-----|--------|----------|
| `identidade.spec.ts` | `e2e/helpers.ts` | `expectNoAxeViolations`, `comTema`, `TEMAS` | ✓ LIGADO | importados e usados nos 7 x 2 casos |
| `verify-remote-web.sh` | `opengraph-image.jpg` | lê `og:image` da capa e busca o caminho no host verificado | ✓ LIGADO | executado em produção com sucesso |
| `docs/runbooks/deploy.md` | `verify-remote-web.sh` | checagem pós-deploy | ✓ LIGADO | mencionado no runbook (grep) |
| `layout.tsx` | `ThemeToggle`/`THEME_INIT_SCRIPT` | header e `<head>` | ✓ LIGADO | SSR de produção traz `data-theme="dark"`; botão no header |

### Rastreio de Dados (Nível 4)

Páginas institucionais, capa e `/kit` são conteúdo estático por desenho (sem dado dinâmico). O único dado dinâmico é `/status`: produção mostra o commit `69906f2...` e `Banco up`, vindos da API NestJS (FLUINDO, não estático).

### Verificações Comportamentais

| Comportamento | Comando | Resultado | Status |
|---------------|---------|-----------|--------|
| Suíte unitária do web | `pnpm test` em `apps/web` | 25 arquivos, 376 testes passam | ✓ PASS |
| Typecheck do web | `pnpm --filter @blog/web typecheck` | sem erros | ✓ PASS |
| Rotas e ativos em produção | `curl` nas 7 rotas, ícones, og, manifesto | todos 200 (404 na inexistente) com tipos certos | ✓ PASS |
| Headers de segurança em produção | `curl -I /` | CSP, nosniff, X-Frame-Options, referrer-policy presentes | ✓ PASS |
| E2E (Playwright) | não executável neste WSL | usada a evidência da CI, run 46146314977 | ? SKIP (coberto pela CI) |

### Execução de Sondas

| Sonda | Comando | Resultado | Status |
|-------|---------|-----------|--------|
| `scripts/verify-remote-web.sh` | `bash scripts/verify-remote-web.sh https://blog-no-law.vercel.app` | `REMOTE_WEB_OK https://blog-no-law.vercel.app` | ✓ PASS |

### Cobertura de Requisitos

Todos os 7 IDs de requisito declarados nos PLAN da fase constam em `REQUIREMENTS.md`, nenhum órfão (UX-04 é da Fase 6 e não foi reivindicado aqui).

| Requisito | Planos | Descrição | Status | Evidência |
|-----------|--------|-----------|--------|-----------|
| VIS-01 | 02-03, 02-08, 02-09, 02-10, 02-11, 02-13 | Tokens (cores, tipografia, espaçamento), temas claro/escuro, contraste AA | ✓ SATISFEITO | `tokens.ts`/`globals.css`/`contrast.test.ts`; axe nos dois temas na CI; `/kit` |
| VIS-02 | 02-04, 02-08, 02-09, 02-11, 02-12, 02-14 | Logo no header, favicon e imagem padrão de preview | ✓ SATISFEITO | header com `DragonMark`; ícones e og:image 1200x630 em produção (preview real é item humano) |
| VIS-03 | 02-03, 02-05, 02-06, 02-08, 02-09, 02-13 | Kit de componentes base Tailwind + shadcn/ui com a identidade | ✓ SATISFEITO | `components/ui/*`, `components.json`, `/kit` |
| VIS-04 | 02-01, 02-09 | Direção visual escolhida a partir de mockups antes das telas | ✓ SATISFEITO | sketches 001/002 e WRAP-UP-SUMMARY, ancestral do primeiro commit de tela |
| UX-01 | 02-05, 02-06, 02-07, 02-09, 02-11, 02-14 | Layout responsivo celular e desktop | ✓ SATISFEITO | E2E 320/375/412 px sem rolagem lateral; menu ☰ abaixo de 768px; E2E no projeto `mobile` |
| UX-02 | 02-01, 02-09, 02-10 | Alterna entre tema claro e escuro | ✓ SATISFEITO | `theme.ts`, `theme-toggle.tsx`, `tema.spec.ts` verde na CI |
| UX-03 | 02-02, 02-06, 02-09 | Sobre o clã, Regras e Política de Privacidade acessíveis | ✓ SATISFEITO | três rotas 200 em produção com `h1` e conteúdo |

`REQUIREMENTS.md` já marca os 7 como `Complete` e a rastreabilidade bate com a Fase 2.

### Anti-padrões Encontrados

Nenhum `TBD/FIXME/XXX/TODO/HACK/PLACEHOLDER` em `apps/web/app`, `components`, `lib`, `scripts/brand` e `scripts/verify-remote-web.sh`. Sem stubs: páginas renderizam conteúdo real. Sem `dangerouslySetInnerHTML` no escopo (conferido também pelo gate de HTML bruto da CI).

| Arquivo | Linha | Padrão | Severidade | Impacto |
|---------|-------|--------|------------|---------|
| `apps/web/lib/security-headers.ts` | ~52 | `script-src 'self' 'unsafe-inline'` | Aviso (advisory) | Dívida documentada (WR-02), adiada para a Fase 4; sem efeito no objetivo da Fase 2 |

### Verificação Humana Necessária

1. **Preview no Discord e no WhatsApp.** Teste: colar `https://blog-no-law.vercel.app`. Esperado: imagem 1200x630 do clã e título "Blog No Law". Por que humano: só os crawlers reais mostram o resultado.
2. **Celular real nos dois temas.** Teste: capa, páginas de leitura e menu ☰. Esperado: legível e confortável, inclusive sobre a textura e perto das pétalas. Por que humano: axe não mede contraste sobre imagem/gradiente.
3. **Aprovação do autor** dos textos de Sobre/Regras/Privacidade e do recorte do emblema (D-01, 02-12). Por que humano: decisão de conteúdo e de marca.
4. **`favicon.ico` em navegador sem SVG.** Esperado: dragões na aba. Por que humano: o que a aba exibe só se vê no navegador.

### Resumo de Lacunas

Nenhuma lacuna bloqueante. A meta da fase (um site reconhecível como a casa do clã, com logo, paleta, dois temas, responsivo, páginas institucionais, kit e testes na CI, no ar) está atingida e comprovada na produção. Pontos de atenção (não bloqueiam): (a) o código das correções do review (c72230c..2bcc453) ainda não está em `main`/produção, e os E2E ajustados por elas só rodarão na CI do PR final; (b) a CSP com `unsafe-inline` deve ser apertada antes da Fase 4 receber conteúdo de usuário, e hoje nada impede o esquecimento além da nota em STATE.md.

---

_Verificado: 2026-11-28T13:30:00Z_
_Verificador: Claude (gsd-verifier)_
