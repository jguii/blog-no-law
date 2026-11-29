---
phase: 02-identidade-visual-no-law
verified: 2026-11-29T12:20:00Z
status: passed
score: 5/5 critérios do roadmap verificados (e 7/7 requisitos satisfeitos); 0 itens humanos pendentes (UAT 4/4)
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
  - "apps/web/app/global-error.tsx"
  - "apps/web/app/globals.css"
  - "apps/web/app/layout.tsx"
  - "apps/web/app/page.tsx"
  - "apps/web/components/mobile-menu.tsx"
  - "apps/web/components/theme-toggle.tsx"
  - "apps/web/e2e/identidade.spec.ts"
  - "apps/web/e2e/navegacao.spec.ts"
  - "apps/web/lib/site.ts"
  - "apps/web/lib/theme.ts"
  - "apps/web/lib/tokens.ts"
  - "apps/web/public/brand/emblema.png"
  - "scripts/brand/images.mjs"
  - "scripts/verify-remote-web.sh"
covered_digest: "v4:sha256:c3f0ada096b1ebeb194b9e64f07848e05dce81aadc7af509f6a8aa9ef58cafaa"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: "5/5 + 4 itens humanos"
  gaps_closed:
    - "UAT teste 3: emblema da capa sem as pontas vermelhas das nuvens (quick 261129-gkj)"
  gaps_remaining: []
  regressions: []
advisory:
  - finding: "CSP v1 com 'unsafe-inline' em script-src (WR-02 do 02-REVIEW.md) adiada para a Fase 4"
    category: security
    reason: "Hoje o site só renderiza texto estático; vira risco real quando chegar conteúdo de usuário. Registrada em STATE.md (Blockers/Concerns, Fase 4) e na 02-SECURITY.md (T-02-20) como bloqueante da Fase 4."
    evidence_status: "dívida aceita e documentada; fora do escopo do objetivo da Fase 2"
  - finding: "As correções do code review (c72230c..2bcc453) e os quick tasks 261128-f8e e 261129-gkj ainda não estão em main/produção; os E2E ajustados (navegacao.spec.ts, nome 'Menu') só rodarão na CI do PR final"
    category: other
    reason: "O Playwright não roda neste WSL. Cobertura local: unitários 376/376, scripts 98/98, api 18, shared 10, typecheck e check:raw-html verdes. A primeira execução real do E2E dessas mudanças é a CI do PR final (/gsd-ship)."
    evidence_status: "unitários e contratos verdes localmente; E2E pendente na CI do PR final"
---

# Fase 2: Identidade visual No Law — Relatório de Verificação

**Objetivo da fase:** As a visitante do blog, I want to navegar por um site com a cara do clã No Law (logo, paleta, tema claro e escuro) no celular e no desktop, so that o blog seja reconhecido como a casa do clã antes mesmo dos primeiros posts.
**Verificado em:** 2026-11-29T12:20:00Z
**Status:** passed
**Re-verificação:** Sim, após correções do code review, dois quick tasks e a UAT (o relatório anterior ficou obsoleto porque o código coberto mudou)

## Alcance do Objetivo

A hipótese de partida foi que a meta não foi cumprida. Foi tentada a refutação contra o código da branch `gsd/phase-02-identidade-visual-no-law` e contra a produção (https://blog-no-law.vercel.app), sem confiar nos SUMMARY. Nenhuma falha apareceu. Os 5 critérios do roadmap têm evidência independente e os 4 itens humanos do relatório anterior foram resolvidos pela UAT (`02-UAT.md`: 4/4 passaram, 0 pendentes, a lacuna do emblema foi fechada e provada por teste).

### O que mudou desde o relatório anterior (verificado no código)

| Mudança | Onde | Verificação |
|---|---|---|
| WR-01: `global-error` volta à capa com `<a href="/">` (navegação completa) | `apps/web/app/global-error.tsx` | diff lido; teste novo em `global-error.test.tsx`; suíte web verde |
| WR-03: `ThemeToggle` não força o escuro com o storage bloqueado (`themeOnMount`) e acompanha o evento `storage` | `lib/theme.ts`, `components/theme-toggle.tsx` | diff lido; casos novos em `theme.test.ts` |
| IN-02: menu móvel com rótulo fixo "Menu" e Esc só com o foco na faixa (`escapeClosesMenu`) | `components/mobile-menu.tsx` | diff lido; `mobile-menu.test.tsx` e `navegacao.spec.ts` usam o nome "Menu"; nenhuma ocorrência restante de "Abrir menu"/"Fechar menu" que contradiga |
| IN-03: `--muted-foreground` da faixa com contraste AA sobre o preto | `globals.css` + `tokens.ts` | token espelhado nos dois arquivos e par `faixa/muted-foreground` em `CONTRAST_PAIRS` (4.5); `contrast.test.ts` verde |
| WR-04: `verify-remote-web.sh` confere CSP, nosniff, referrer e tipo dos ícones | `scripts/verify-remote-web.sh` | `verify-remote-web.test.mjs` verde; sonda executada agora contra produção: `REMOTE_WEB_OK` |
| Quick 261128-f8e: parágrafo novo da capa, texto do autor | `apps/web/app/page.tsx` | texto no código idêntico ao esperado em `page.test.tsx:26` |
| Quick 261129-gkj: emblema sem as pontas vermelhas das nuvens | `scripts/brand/images.mjs`, `public/brand/emblema.png` | `images.test.mjs` (linhas 207 e 226) exige 0 pixels vermelhos nas duas zonas, no gerador e no arquivo versionado, e preserva o dragão vermelho; emblema é PNG 600x600 RGBA |

### Verdades Observáveis (critérios do ROADMAP, o contrato)

| # | Verdade | Status | Evidência |
|---|---------|--------|-----------|
| 1 | O autor comparou mockups de direções alternativas e a direção escolhida ficou registrada antes de qualquer tela real | ✓ VERIFICADO | `.planning/sketches/WRAP-UP-SUMMARY.md` (commit f7307ae) registra a direção "Síntese (B+A+C)"; f7307ae é ancestral do primeiro commit de tela (`feat(02-01)`, ddddc12) e de `origin/main`. Sem alteração desde a verificação anterior. |
| 2a | Visitante vê a logo (dragões + "No Law") no header e o favicon na aba | ✓ VERIFICADO | `site-header.tsx` com `DragonMark` + "No Law"; produção serve `/favicon.ico`, `/icon.svg`, `/icon1.png` e `apple-touch-icon` com os tipos certos (sonda `REMOTE_WEB_OK` re-executada agora). Favicon aprovado pelo autor na UAT (teste 3) e `.ico` com 16 e 32 px conferido (teste 4). |
| 2b | Ao compartilhar o link aparece a imagem padrão de preview com a logo | ✓ VERIFICADO | og:image absoluto 1200x630 `image/jpeg` em produção; a UAT (teste 1) conferiu as tags servidas a um user-agent de Discordbot (og:title, og:description, og:locale, twitter:card) e o autor aprovou a imagem. |
| 2c | Alterna entre claro e escuro e a escolha persiste entre visitas | ✓ VERIFICADO | `lib/theme.ts` (allowlist `resolveTheme`, `THEME_INIT_SCRIPT` antes da pintura), `theme-toggle.tsx` grava em `localStorage`; `tema.spec.ts` passou na CI do merge 69906f2. A correção WR-03 preserva o comportamento e está coberta por `theme.test.ts` (leitura bloqueada mantém o tema atual). Autor aprovou os dois temas (UAT teste 2). |
| 3 | Sobre, Regras e Privacidade legíveis, layout adaptável, sem rolagem horizontal | ✓ VERIFICADO | Três rotas 200 em produção com um `h1`; conteúdo real em `lib/conteudo.ts` renderizado como texto JSX; `identidade.spec.ts` confere `scrollWidth <= innerWidth` em 320/375/412 px nos dois temas (CI do merge). Textos aprovados pelo autor (UAT teste 3). |
| 4 | Página de referência do kit mostra componentes e tokens; os dois temas atingem AA | ✓ VERIFICADO | `/kit` em produção (200, noindex); `tokens.ts` + `contrast.test.ts` travam o hex de `globals.css` e provam as razões AA por par, agora incluindo `faixa/muted-foreground`; `pnpm test` do web rodado agora: 25 arquivos, 376 testes verdes. axe com zero violações nos dois temas em 7 rotas (CI do merge). |
| 5 | Testes passam na CI e o shell está no ar | ✓ VERIFICADO | Evidência da CI do merge 69906f2 (run 46146314977, todos os jobs e `ci-ok` verdes, e2e 95 passed / 11 skipped por desenho); produção responde e `verify-remote-web.sh` retorna `REMOTE_WEB_OK` agora. Gates locais em HEAD rodados por mim: web 376, api 18, shared 10, scripts 98 (`node --test scripts/`), typecheck do web sem erros, `check:raw-html` = `RAW_HTML_OK`. |

**Pontuação:** 5/5 verdades verificadas; 0 comportamentais sem verificação.

### Truths do PLAN 02-09 (adicionais)

| Truth | Status | Evidência |
|-------|--------|-----------|
| axe zero violações, um `h1`, header e rodapé em 7 rotas x 2 temas | ✓ VERIFICADO | `identidade.spec.ts`, verde na CI do merge |
| Sem violação de CSP no console | ✓ VERIFICADO | teste `securitypolicyviolation`, verde na CI do merge; `02-SECURITY.md` T-02-19..21 fechadas |
| `og:image` absoluto `image/jpeg`, CSP, `X-Frame-Options`, noindex em `/kit` e `/status` | ✓ VERIFICADO | sonda `verify-remote-web.sh` ampliada (WR-04) passa em produção |
| Preview no Discord/WhatsApp; favicon.ico; celular real; aprovação do autor | ✓ VERIFICADO (humano) | `02-UAT.md`: 4/4 aprovados pelo autor, com evidência registrada |

### Artefatos Requeridos

| Artefato | Esperado | Status | Detalhes |
|----------|----------|--------|----------|
| `apps/web/app/layout.tsx` | Shell com tema escuro SSR, script anti-flash, header/footer | ✓ VERIFICADO | inalterado desde a verificação anterior, ligado em toda rota |
| `apps/web/app/globals.css` + `lib/tokens.ts` | Tokens do clã, claro e escuro | ✓ VERIFICADO | contrato travado por `contrast.test.ts`; novo token `--muted-foreground` da faixa em ambos |
| `components/ui/*`, `components.json` | Kit base Tailwind + shadcn/ui | ✓ VERIFICADO | usado em capa, páginas e `/kit` |
| `app/{sobre,regras,privacidade}/page.tsx` + `lib/conteudo.ts` | Páginas institucionais | ✓ VERIFICADO | conteúdo real, aprovado pelo autor |
| `app/page.tsx` | Capa com o parágrafo do autor | ✓ VERIFICADO | texto novo no código e travado em `page.test.tsx` |
| `public/brand/emblema.png`, `scripts/brand/images.mjs` | Emblema sem pontas vermelhas | ✓ VERIFICADO | PNG 600x600 RGBA; `patchCloudTips` no gerador; teste do arquivo versionado exige 0 pixels de ponta |
| `app/icon.svg`, `favicon.ico`, `icon1.png`, `apple-icon.png`, `opengraph-image.jpg` | Ícones e preview | ✓ VERIFICADO | servidos em produção com tipos corretos |
| `app/kit/page.tsx`, `not-found.tsx`, `global-error.tsx` | Kit e telas de erro | ✓ VERIFICADO | `global-error` agora usa navegação completa de volta à capa |
| `scripts/verify-remote-web.sh` (+ teste) | Prova HTTPS da identidade | ✓ VERIFICADO | executado: `REMOTE_WEB_OK`; teste 35/35 |
| `apps/web/e2e/identidade.spec.ts`, `navegacao.spec.ts` + `docs/bdd/*.feature.md` | E2E e BDD | ✓ VERIFICADO | substantivos; `navegacao.spec.ts` alinhado ao rótulo "Menu" |

### Verificação de Ligações (key links)

| De | Para | Via | Status | Detalhes |
|----|------|-----|--------|----------|
| `layout.tsx` | `ThemeToggle`/`THEME_INIT_SCRIPT` | header e `<head>` | ✓ LIGADO | `theme-toggle.tsx` importa `themeOnMount`/`resolveTheme` de `lib/theme` |
| `mobile-menu.tsx` | `site-header` | menu ☰ na faixa | ✓ LIGADO | `escapeClosesMenu` usa `closest('header')`; testado em `mobile-menu.test.tsx` |
| `globals.css` | `tokens.ts` | espelho do hex | ✓ LIGADO | `contrast.test.ts` falha se divergir |
| `images.mjs` | `emblema.png` | gerador produz o arquivo versionado | ✓ LIGADO | teste do gerador e teste do arquivo ambos verdes |
| `verify-remote-web.sh` | produção | HTTPS | ✓ LIGADO | `REMOTE_WEB_OK` agora |

### Rastreio de Dados (Nível 4)

Capa, páginas institucionais e `/kit` são conteúdo estático por desenho. O único dado dinâmico é `/status` (commit e estado do banco vindos da API), inalterado e verificado na rodada anterior.

### Verificações Comportamentais (rodadas nesta verificação)

| Comportamento | Comando | Resultado | Status |
|---------------|---------|-----------|--------|
| Suíte unitária do web | `pnpm test` em `apps/web` | 25 arquivos, 376 testes | ✓ PASS |
| Scripts (emblema, ícones, sonda) | `node --test scripts/` | 98 testes, 0 falhas | ✓ PASS |
| API e shared | `pnpm test` nos dois pacotes | 18 e 10 testes | ✓ PASS |
| Typecheck do web | `pnpm --filter @blog/web typecheck` | sem erros | ✓ PASS |
| Gate de HTML bruto | `node scripts/check-no-raw-html.mjs` | `RAW_HTML_OK` | ✓ PASS |
| E2E (Playwright) | não executável neste WSL | evidência da CI do merge 69906f2 para o que não mudou; as mudanças novas dependem da CI do PR final | ? SKIP (advisory) |

### Execução de Sondas

| Sonda | Comando | Resultado | Status |
|-------|---------|-----------|--------|
| `scripts/verify-remote-web.sh` | `bash scripts/verify-remote-web.sh https://blog-no-law.vercel.app` | `REMOTE_WEB_OK https://blog-no-law.vercel.app` | ✓ PASS |

### Cobertura de Requisitos

Os 7 IDs declarados nos 14 PLAN (VIS-01, VIS-02, VIS-03, VIS-04, UX-01, UX-02, UX-03) constam em `REQUIREMENTS.md`, todos marcados `[x]` e `Complete` na tabela de rastreabilidade (Phase 2). Nenhum órfão: UX-04 é da Fase 6 e nenhum plano da Fase 2 o reivindica.

| Requisito | Descrição | Status | Evidência |
|-----------|-----------|--------|-----------|
| VIS-01 | Tokens (cores, tipografia, espaçamento), temas claro/escuro, contraste AA | ✓ SATISFEITO | `tokens.ts`/`globals.css`/`contrast.test.ts`; axe nos dois temas na CI; `/kit` |
| VIS-02 | Logo no header, favicon e imagem padrão de preview | ✓ SATISFEITO | header com `DragonMark`; ícones e og:image 1200x630 em produção; aprovados pelo autor |
| VIS-03 | Kit de componentes base Tailwind + shadcn/ui com a identidade | ✓ SATISFEITO | `components/ui/*`, `components.json`, `/kit` |
| VIS-04 | Direção visual escolhida a partir de mockups antes das telas | ✓ SATISFEITO | sketches e WRAP-UP-SUMMARY, ancestral do primeiro commit de tela |
| UX-01 | Layout responsivo celular e desktop | ✓ SATISFEITO | E2E 320/375/412 px sem rolagem lateral; menu ☰; autor aprovou no celular e no desktop |
| UX-02 | Alterna entre tema claro e escuro | ✓ SATISFEITO | `theme.ts`, `theme-toggle.tsx`, `tema.spec.ts` verde na CI do merge |
| UX-03 | Sobre o clã, Regras e Política de Privacidade acessíveis | ✓ SATISFEITO | três rotas 200 em produção; textos aprovados pelo autor |

### Anti-padrões Encontrados

Varredura de `TBD/FIXME/XXX/TODO/HACK/PLACEHOLDER` em `apps/web/app`, `components`, `lib`, `scripts/brand` e `scripts/verify-remote-web.sh` (fora dos testes): nenhum resultado. Sem stubs; sem `dangerouslySetInnerHTML`. `02-SECURITY.md`: 32/32 ameaças fechadas, `threats_open: 0`. `02-UI-REVIEW.md`: 19/24, sem bloqueadores.

| Arquivo | Linha | Padrão | Severidade | Impacto |
|---------|-------|--------|------------|---------|
| `apps/web/lib/security-headers.ts` | ~52 | `script-src 'self' 'unsafe-inline'` | Aviso (advisory) | Dívida documentada (WR-02/T-02-20), bloqueante registrada para a Fase 4; sem efeito no objetivo da Fase 2 |

### Verificação Humana Necessária

Nenhuma. Os 4 itens do relatório anterior foram resolvidos na UAT (`02-UAT.md`, `status: complete`, 4 passaram, 0 problemas, 0 pendentes), e a lacuna do emblema foi fechada e travada por teste objetivo.

### Resumo de Lacunas

Nenhuma lacuna. A meta da fase (um site reconhecível como a casa do clã, com logo, paleta, dois temas, responsivo, páginas institucionais, kit e testes) está atingida: provada em produção para o que já foi publicado (merge 69906f2) e provada localmente (unitários, contratos e sonda) para as mudanças posteriores, que seguem no PR final da fase. Pontos de atenção que não bloqueiam: (a) o E2E dessas últimas mudanças só roda na CI do PR final; (b) a CSP com `unsafe-inline` precisa ser apertada antes de a Fase 4 receber conteúdo de usuário.

---

_Verificado: 2026-11-29T12:20:00Z_
_Verificador: Claude (gsd-verifier)_
