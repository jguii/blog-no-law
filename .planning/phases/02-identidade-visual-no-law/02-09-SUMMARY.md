---
phase: 02-identidade-visual-no-law
plan: 09
subsystem: testing
tags: [playwright, axe, csp, verify-remote-web, vercel, github-actions, bdd]

requires:
  - phase: 02-identidade-visual-no-law
    provides: "Planos 02-01 a 02-14 (tema, marca, header/rodapé, capa, páginas, kit, CSP, E2E por página, helpers.ts)"
provides:
  - "scripts/verify-remote-web.sh: prova HTTPS da identidade publicada (REMOTE_WEB_OK / REMOTE_WEB_FAIL {item})"
  - "apps/web/e2e/identidade.spec.ts: axe nos dois temas em 7 rotas, sem rolagem horizontal em 320/375/412, sem violação de CSP"
  - "Cenários BDD transversais da identidade visual"
  - "PR #10 mergeado na main e identidade da Fase 2 verificada em produção"
affects: [fase-03-login-discord, fase-04-publicar-e-moderar, uat-fase-02]

actuals:
  tokens: 7973
  tasks: 3
  commits: 3
plan_head_before: 6ff2925cc533076e341ce32200b82eaa0be9b87e
plan_head_after: 9a079e4270de90e96040370fa4f2242c2da430ac

tech-stack:
  added: []
  patterns:
    - "Script de verificação remota testado com servidor HTTP falso no mesmo processo (spawn assíncrono, nada de rede externa)"
    - "E2E transversal parametrizado por tema x rota, com `test.skip(!isMobile)` para o que só vale no celular"
    - "Coletor de `securitypolicyviolation` por addInitScript, somado às mensagens do console"

key-files:
  created:
    - scripts/verify-remote-web.sh
    - scripts/verify-remote-web.test.mjs
    - apps/web/e2e/identidade.spec.ts
    - docs/bdd/identidade-visual.feature.md
  modified:
    - docs/runbooks/deploy.md
    - .planning/STATE.md

key-decisions:
  - "O verify-remote-web.sh separa X-Frame-Options (REMOTE_WEB_FAIL xframe) da CSP (REMOTE_WEB_FAIL csp), para a falha dizer qual cabeçalho sumiu"
  - "O og:image é lido por node (independe da ordem dos atributos da meta) e só o caminho dele é buscado no host verificado, então o script serve à produção e a um next start local"
  - "E2E rodado localmente na imagem oficial do Playwright (Docker, rede do compose) antes do push, para a CI passar de primeira"

patterns-established:
  - "Verificação de produção da identidade: bash scripts/verify-remote-web.sh \"$(gh variable get WEB_BASE_URL --env production)\" depois de cada deploy do web"

requirements-completed: [VIS-01, VIS-02, VIS-03, VIS-04, UX-01, UX-02, UX-03]

coverage:
  - id: D1
    description: "verify-remote-web.sh prova a identidade publicada (capa escura com slogan, CSP, X-Frame-Options, og:image jpeg absoluto, ícones, noindex, páginas) e falha com o item certo"
    requirement: "VIS-02"
    verification:
      - kind: unit
        ref: "scripts/verify-remote-web.test.mjs (12 testes)"
        status: pass
      - kind: integration
        ref: "bash scripts/verify-remote-web.sh http://127.0.0.1:3120 (next start do build real) => REMOTE_WEB_OK"
        status: pass
    human_judgment: false
  - id: D2
    description: "Suíte E2E transversal: axe (WCAG 2.1 A/AA) nos dois temas em /, /sobre, /regras, /privacidade, /kit, /status e 404, sem rolagem horizontal em 320/375/412px, sem violação de CSP"
    requirement: "UX-01"
    verification:
      - kind: e2e
        ref: "apps/web/e2e/identidade.spec.ts (CI run 46146314977, job e2e: 95 passed, 11 skipped)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Os 9 arquivos de E2E da fase rodaram de verdade na CI e o PR da fase ficou com ci-ok verde"
    requirement: "UX-03"
    verification:
      - kind: e2e
        ref: "gh pr checks 10 --required: ci-ok, e2e, lint, typecheck, test-api, test-web, postgrest-anon, docker-build, secrets todos pass"
        status: pass
    human_judgment: false
  - id: D4
    description: "O shell com a nova identidade está em produção: REMOTE_WEB_OK em https://blog-no-law.vercel.app e /status mostrando o commit da main vindo da API"
    requirement: "VIS-01"
    verification:
      - kind: other
        ref: "VERIFY_TIMEOUT_S=600 bash scripts/verify-remote-web.sh $WEB_BASE_URL => REMOTE_WEB_OK; /status data-testid=api-commit = 69906f21 (merge da main)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Preview real do link no Discord e no WhatsApp, leitura confortável no celular real nos dois temas, aprovação do autor dos textos e dos ativos, favicon.ico como reserva"
    requirement: "VIS-02"
    verification: []
    human_judgment: true
    rationale: "Depende do crawler e do cache de cada aplicativo, de um aparelho real e do julgamento do autor; o axe não avalia contraste sobre imagem ou gradiente"
  - id: D6
    description: "Runbook, BDD e STATE atualizados (verify-remote-web, NEXT_PUBLIC_SITE_URL, dívida da CSP com nonce na Fase 4, pendência do texto do Sobre)"
    verification:
      - kind: other
        ref: "grep -c verify-remote-web.sh docs/runbooks/deploy.md => 2; grep -c unsafe-inline .planning/STATE.md => 1"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-11-28
status: complete
---

# Phase 2 Plan 09: Fechamento da fase em produção Summary

**Script `verify-remote-web.sh` (testado, REMOTE_WEB_OK em produção), suíte E2E transversal com axe nos dois temas em 7 rotas, PR #10 com `ci-ok` verde de primeira, merge na `main` e a identidade da Fase 2 comprovada no ar.**

## Performance

- **Duration:** ~45 min
- **Started:** 2026-11-28T12:15:00Z (aprox.)
- **Completed:** 2026-11-28T12:54:05Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 6 (4 criados, 2 alterados)

## Accomplishments

- `scripts/verify-remote-web.sh` espera por polling a capa trazer `data-theme="dark"` e o slogan, e então confere CSP com `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `og:image` absoluto cujo caminho responde `image/jpeg`, `/icon.svg` (`image/svg+xml`), `/favicon.ico`, `/apple-icon.png`, `noindex` em `/kit` e `/status` e `h1` em `/sobre`, `/regras` e `/privacidade`. Imprime só rota e item. Os 12 testes rodam contra um servidor HTTP falso, e o script passou contra o build real (`next start`).
- `apps/web/e2e/identidade.spec.ts` + `docs/bdd/identidade-visual.feature.md`: 14 testes de axe (7 rotas x 2 temas, com exatamente um `h1`, `banner`, `contentinfo` e `data-theme` certo), 6 de rolagem horizontal (320/375/412 x 2 temas, só no `mobile`) e 2 de violação de CSP (evento `securitypolicyviolation` e console, em todas as rotas, inclusive `/kit`).
- Os 9 arquivos de E2E da fase (106 testes nos projetos `chromium` e `mobile`) rodaram pela primeira vez de ponta a ponta: 95 passaram e 11 foram puladas por desenho (`isMobile`), tanto localmente no Chromium oficial (imagem Docker do Playwright) quanto na CI.
- PR #10 mergeado por merge commit; `Deploy API` e CI da `main` verdes; produção com `COMMIT_LIVE` e `REMOTE_WEB_OK`.
- VIS-04 conferido: o registro da direção visual (`f7307ae`) é ancestral do primeiro commit de tela (`db34842`) e está na `main`.

## Evidência de produção (Task 3)

| Item | Valor |
| --- | --- |
| PR | #10 (https://github.com/jguii/blog-no-law/pull/10), `MERGED` por merge commit |
| SHA do merge na `main` | `69906f213ee1c0683a8d0f9fdc14ce18ba69ebf2` |
| Run da CI do PR | 46146314977 (todos os jobs `pass`, `ci-ok` verde) |
| Run da CI da `main` | 46146560717 (`success`) |
| Run do `Deploy API` | 46146739574 (`success`) |
| `wait-for-commit.sh` | `COMMIT_LIVE 69906f213ee1c0683a8d0f9fdc14ce18ba69ebf2` |
| `verify-remote-web.sh` | `REMOTE_WEB_OK https://blog-no-law.vercel.app` |
| `/status` em produção | `api-commit` = `69906f21...` (igual ao SHA da `main`), `api-db` = `up` |

## Task Commits

1. **Task 1 (tracer): `verify-remote-web.sh` prova a identidade num servidor real**
   - RED: `9ee9223` (test) - 12 testes contra um servidor falso; falharam com `127 !== 2` (script ausente) e a evidência foi validada por `gsd_run check tdd-red-evidence` (`RED_EVIDENCE_OK`, `target_test_failed`)
   - GREEN: `2152ee1` (feat) - 12/12 passam e `REMOTE_WEB_OK http://127.0.0.1:3120` contra o `next start` do build real
2. **Task 2: E2E transversal, BDD, runbook, STATE e o PR com `ci-ok` verde** - `9a079e4` (test)
3. **Task 3: merge na `main` e produção comprovada** - sem commit próprio (merge `69906f21` pelo PR #10)

**Plan metadata:** commit `docs(02-09)` seguinte (SUMMARY, STATE, ROADMAP, REQUIREMENTS)

## TDD Gate Compliance

RED (`9ee9223`) antes do GREEN (`2152ee1`) na tarefa tracer, sem REFACTOR (nada a limpar). Semantic assessment do RED: o teste alvo "sem argumento: imprime o uso e sai 2" executou e falhou na asserção planejada (`127 !== 2`, porque o script não existia); os 12 testes falharam por esse motivo, nenhum por sintaxe, import ou fixture.

## Files Created/Modified

- `scripts/verify-remote-web.sh` - verificação HTTPS da identidade publicada
- `scripts/verify-remote-web.test.mjs` - 12 testes contra servidor HTTP falso
- `apps/web/e2e/identidade.spec.ts` - suíte transversal (axe, rolagem lateral, CSP)
- `docs/bdd/identidade-visual.feature.md` - cenários transversais (`@e2e`, `@integration`, `@manual`)
- `docs/runbooks/deploy.md` - checagem de produção da identidade e a variável `NEXT_PUBLIC_SITE_URL`
- `.planning/STATE.md` - dívida da CSP (Fase 4), item da home resolvido e pendência do texto do Sobre

## Decisions Made

- `X-Frame-Options` falha como `xframe` e a CSP como `csp`: o plano listava só `csp` na saída, mas o servidor saudável do `<behavior>` exigia os dois cabeçalhos e uma única etiqueta esconderia qual deles sumiu.
- O E2E foi rodado antes do push na imagem oficial do Playwright em Docker, na rede do compose (o `--network host` do Docker Desktop não enxerga o `127.0.0.1` do WSL), com um `pnpm` de mentira que só repassa `exec`. Isso evitou ciclos de correção na CI.

## Deviations from Plan

### Auto-fixed Issues

Nenhuma. A CI ficou verde no primeiro ciclo (run 46146314977), então não houve `fix(02-09)`.

### Ajustes de interpretação

- **Etiqueta `xframe`** acrescentada à lista de saídas do script (ver Decisions Made); a lista do plano (`shell|csp|og_image|icon|noindex:/kit|noindex:/status|page:/rota`) ganhou `xframe`. Documentada no cabeçalho do script e no runbook.
- **Task 3, verificação do `/status`:** o `api-commit` conferido é o do merge (`69906f21`), como o plano pedia.

---

**Total deviations:** 0 auto-fixed, 1 ajuste de interpretação (etiqueta `xframe`)
**Impact on plan:** nenhum; o contrato do script ficou mais preciso.

## Issues Encountered

- O `pnpm run verify` falhou uma vez no `typecheck` do web (`.next/types/validator.ts: Cannot find module './routes.js'`): corrida entre o `build` do web (que regenera `.next/types`) e o `typecheck` no mesmo grafo do turbo. A repetição passou (`FULL TURBO`) e o pre-push do push também. Não é causado por esta tarefa; vale um item de backlog se voltar a aparecer em máquina local (na CI o `typecheck` roda sozinho).
- O WSL não tinha o `docker` no PATH (o Docker Desktop do Windows estava fechado), e o pre-push exige `docker compose`. O Docker Desktop foi aberto pelo executável do Windows (`Docker Desktop.exe`), o `docker` voltou ao WSL e o pre-push rodou normalmente, sem `--no-verify`.
- O `--network host` do Docker Desktop não alcança o `127.0.0.1` do WSL; por isso o E2E local usou a rede `blognolaw_default` com `E2E_DATABASE_URL` apontando para `db-test:5432`.

## Conferências manuais pendentes (UAT do fim da fase)

Nenhuma foi executada nem esperada por este plano (`human_verify_mode: end-of-phase`); o orquestrador as transforma no UAT:

1. **Preview no Discord e no WhatsApp:** colar `https://blog-no-law.vercel.app` numa conversa de cada um; o preview deve mostrar a imagem do clã (emblema e slogan) e o título "Blog No Law". Se aparecer um preview antigo, é cache do aplicativo: conferir de novo mais tarde.
2. **Celular real:** abrir a capa, Sobre, Regras e Privacidade nos dois temas: leitura confortável, menu ☰ funcionando, nada rolando de lado, texto legível sobre a textura do pergaminho e perto das pétalas (o axe não avalia contraste sobre imagem ou gradiente).
3. **Autor:** ler e aprovar (ou pedir ajuste) os textos de Sobre, Regras e Privacidade (02-02); conferir o recorte do emblema na capa, o favicon na aba e a imagem de preview. Decisão pendente do 02-12 (D-01): o recorte mostra duas pontas pequenas de nuvem vermelha na borda de baixo e um corte leve do aro externo nas laterais.
4. **Reserva do favicon:** num navegador sem favicon SVG (ou forçando `/favicon.ico`), a aba mostra os dragões.

Itens técnicos para acompanhar fora do UAT: a dívida "apertar o `script-src` com nonce na Fase 4" está registrada no STATE.md, e em produção a rota `/` continua estática com o `.ts` importado pelo `next.config.ts` carregando na Vercel (`REMOTE_WEB_OK` e os cabeçalhos passaram).

## Known Stubs

Nenhum stub introduzido por este plano.

## Threat Flags

Nenhuma superfície nova além da registrada: o script só faz leituras públicas e não imprime corpo de resposta (T-02-24, coberto por teste "a saída nunca traz corpo de resposta"); o merge seguiu o ruleset (PR, `ci-ok` verde, merge commit, sem `--no-verify` nem force push; T-02-23); SHA, runs e linhas de prova estão acima (T-02-25); rollback do web continua descrito no runbook (T-02-26).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- A Fase 2 está inteira na `main` e em produção; falta só o UAT das conferências manuais acima e o fechamento da fase (`/gsd-verify-work`, revisão e o PR final pelo `/gsd-ship`).
- Fase 3 (login com Discord) herda a CSP v1 (`connect-src 'self'`): o fluxo de login pelo Next não precisa de origem nova, mas qualquer chamada do navegador a outro host exige ajuste em `apps/web/lib/security-headers.ts`.

## Self-Check: PASSED

- Arquivos criados existem: `scripts/verify-remote-web.sh`, `scripts/verify-remote-web.test.mjs`, `apps/web/e2e/identidade.spec.ts`, `docs/bdd/identidade-visual.feature.md`.
- Commits na branch: `9ee9223`, `2152ee1`, `9a079e4` (e o merge `69906f21` na `main`).
- `node --test scripts/verify-remote-web.test.mjs`: 12 passam; `pnpm run verify`: exit 0; `playwright test --list`: 106 testes em 9 arquivos; CI `ci-ok` verde; `REMOTE_WEB_OK` em produção.

---
*Phase: 02-identidade-visual-no-law*
*Completed: 2026-11-28*
