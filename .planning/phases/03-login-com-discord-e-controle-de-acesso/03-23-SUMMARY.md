---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 23
subsystem: ui
tags: [perfil, insignias, contraste, svg, csp, acessibilidade, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-13 (perfil público, contrato perfilPublicoSchema, e2e/perfil.spec.ts) e 03-22 (Avatar com iniciais)"
provides:
  - "corDaInsignia(cor, tema) e ajustarHex em lib/contrast.ts (D-16, 3:1 por tema)"
  - "Insignia, ListaInsignias e SeloPapel (components/conta/insignia.tsx)"
  - "NotaDono e ehDono (components/conta/nota-dono.tsx)"
  - "Perfil completo S6 com avatar 96px, selo, 'No blog desde', insígnias, nota do dono e loading.tsx"
  - "layout.tsx + carregar.ts em /membros/[handle] (404 com status real)"
affects: [03-14, 03-15, fase-6, fase-8]

actuals:
  tokens: 21000
  tasks: 1
  commits: 2

plan_head_before: d5c918b2266aeb8b99a329ebd918672e444b6feb
plan_head_after: 57126a14a1b3b8e6dcd28b803a238bf713c035d0

tech-stack:
  added: []
  patterns:
    - "Cor de terceiros só como atributo fill de dois círculos SVG trocados por classe light:/dark: (sem style, compatível com a CSP)"
    - "Layout de rota que aguarda o carregamento para o 404 sair com status real mesmo com loading.tsx"

key-files:
  created:
    - apps/web/components/conta/insignia.tsx
    - apps/web/components/conta/insignia.test.tsx
    - apps/web/components/conta/nota-dono.tsx
    - apps/web/components/conta/nota-dono.test.tsx
    - apps/web/app/membros/[handle]/loading.tsx
    - apps/web/app/membros/[handle]/layout.tsx
    - apps/web/app/membros/[handle]/layout.test.tsx
    - apps/web/app/membros/[handle]/carregar.ts
  modified:
    - apps/web/lib/contrast.ts
    - apps/web/lib/contrast.test.ts
    - apps/web/app/membros/[handle]/page.tsx
    - apps/web/app/membros/[handle]/page.test.tsx
    - apps/web/e2e/perfil.spec.ts

key-decisions:
  - "Cor do cargo vira hex em corDaInsignia e entra só como fill; cor 0 ou fora de 0..0xffffff vira ponto neutro (classe fill-muted-foreground)"
  - "layout.tsx e carregar.ts fora do files_modified mantidos como desvio justificado (Rule 3): sem eles o loading.tsx devolve 200 para @ inexistente/oculto"
  - "A nota do dono é decidida no cliente por useSessao (ehDono), sem ler cookies na página"

patterns-established:
  - "carregar.ts com React cache compartilhado por layout, generateMetadata e página"

requirements-completed: [AUTH-06]

coverage:
  - id: D1
    description: "corDaInsignia ajusta a cor do cargo a 3:1 por tema (exemplos da UI-SPEC) e cor 0 vira neutra; pares novos no teste de contrato"
    requirement: AUTH-06
    verification:
      - kind: unit
        ref: "apps/web/lib/contrast.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Insignia, ListaInsignias e SeloPapel sem style, com dois círculos SVG por tema; seção some sem insígnias"
    requirement: AUTH-06
    verification:
      - kind: unit
        ref: "apps/web/components/conta/insignia.test.tsx"
        status: pass
    human_judgment: false
  - id: D3
    description: "Perfil completo (avatar 96px, selo, desde em America/Sao_Paulo, nota do dono só para a própria pessoa, iniciais com CDN bloqueada, axe nos dois temas, 320px sem rolagem lateral)"
    requirement: AUTH-06
    verification:
      - kind: unit
        ref: "apps/web/app/membros/[handle]/page.test.tsx, layout.test.tsx, components/conta/nota-dono.test.tsx"
        status: pass
      - kind: e2e
        ref: "bash scripts/e2e-local.sh e2e/perfil.spec.ts e2e/identidade.spec.ts (E2E_LOCAL_OK, 50 passed, 18 skipped)"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 23: Insígnias com a cor do cargo e perfil completo Summary

**O perfil `/membros/@handle` mostra insígnias com o ponto na cor do cargo do Discord ajustada a 3:1 por tema (dois círculos SVG por `fill`, sem `style`), selo de papel, avatar de 96px, "No blog desde" em `America/Sao_Paulo` e a nota que só o dono vê.**

## Performance

- **Tarefas:** 1 (tracer, TDD) em 2 commits de código
- **Continuação:** o executor anterior parou por erro de API depois do commit RED; este executor inspecionou o GREEN parcial, corrigiu o que faltava e fechou.

## Accomplishments

- `corDaInsignia`/`ajustarHex`: mistura com branco (escuro, fundo `#1a0506`) ou preto (claro, fundo `#e2cfb2`) em passos de 5% até 3:1; todos os exemplos da tabela da UI-SPEC conferem; cor 0 e valores fora de 0..0xffffff viram neutro (T-03-70).
- `Insignia`/`ListaInsignias`/`SeloPapel` prontos para o painel (03-14/03-15) e as Fases 6 e 8; `grep -c "style=" insignia.tsx` = 0.
- `NotaDono` (cliente) com `ehDono` testado: só sessão `logado`, confirmada e com o mesmo `@`.
- Página do perfil per S6, D-18 e D-21, mais `loading.tsx` com `role="status"`.
- E2E: nota só no próprio perfil, iniciais com a CDN bloqueada, axe limpo em 1280px e 390px nos dois temas, nome de 100 caracteres sem rolagem lateral em 320px; `identidade.spec.ts` sem violação de CSP.

## Task Commits

1. **Task 1 (RED):** `a0e1501` test(03-23): add failing badge color, seal and profile layout tests
2. **Task 1 (GREEN):** `57126a1` feat(03-23): render badges with readable role colors and the full profile

REFACTOR: não houve commit separado. O código do GREEN já saiu enxuto (Prettier sem alterações, lint e typecheck limpos); nada a refatorar sem mudar comportamento.

## Decisions Made

- **Cor só por `fill`:** dois `<circle>` (escuro com `light:hidden`, claro com `hidden light:inline`), compatível com a CSP estrita e com o teste que proíbe `style=`.
- **Ponto neutro** via classe `fill-muted-foreground` (usa o token do tema).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `layout.tsx`, `layout.test.tsx` e `carregar.ts` fora do `files_modified`**
- **Found during:** Task 1 (herdado do executor anterior; decisão reavaliada e mantida)
- **Issue:** o plano manda criar `loading.tsx`. Com `loading.tsx`, o Next começa a enviar a resposta antes de a página terminar e o status HTTP sai 200; então `@` inexistente ou oculto deixaria de responder 404 de verdade (D-19, coberto pelos E2E de 404 do 03-13).
- **Fix:** `carregar.ts` (com `React.cache`) extrai o carregamento/`notFound` que estava dentro de `page.tsx`; `layout.tsx` o aguarda fora da fronteira do `loading.tsx`. Layout, `generateMetadata` e página compartilham uma única chamada à API por requisição. Alternativa de usar só os arquivos do plano foi descartada: quebraria o 404 e os E2E `Usuário comum não tem perfil...` e `@ inexistente...` (passam).
- **Files modified:** `apps/web/app/membros/[handle]/{carregar.ts,layout.tsx,layout.test.tsx,page.tsx}`
- **Commit:** `57126a1`

**2. [Rule 1 - Bug] Asserção do `page.test.tsx` ajustada**
- **Issue:** a asserção herdada esperava `<time datetime=...>` com o texto "No blog desde fevereiro..." contíguo, mas a UI-SPEC pede `<time datetime>` só em volta da data, e o React serializa o atributo como `dateTime`.
- **Fix:** regex `No blog desde <time ...>fevereiro de 2027</time>` e `<time dateTime="...">`. O comportamento (mês por extenso no fuso `America/Sao_Paulo`: 2027-03-01T02:00Z vira fevereiro) continua sendo testado.
- **Commit:** `57126a1`

**3. [Rule 1 - Bug] `layout.test.tsx` com `vi.fn` rejeitando**
- **Issue:** no Vitest 4.1.12 uma `vi.fn` cuja chamada devolve promessa rejeitada fazia o teste falhar mesmo com o `rejects.toThrow` capturando o erro.
- **Fix:** o mock de `./carregar` virou uma função comum com implementação trocável.
- **Commit:** `57126a1`

## Auth gates

Nenhum.

## Verificação

- `pnpm --filter @blog/shared build`: ok
- `pnpm --filter @blog/web test`: 41 arquivos, 563 testes, todos passando
- `pnpm --filter @blog/web lint`: limpo
- `pnpm --filter @blog/web typecheck`: limpo
- E2E (Docker presente): `flock ... bash scripts/e2e-local.sh e2e/perfil.spec.ts e2e/identidade.spec.ts` imprimiu `E2E_LOCAL_OK` (50 passed, 18 skipped; os skips são casos dos projetos `mobile`/`chromium` que cada spec restringe por viewport).
- Critérios de aceite: `style=` em `insignia.tsx` = 0; `export function corDaInsignia` = 1; `America/Sao_Paulo` em `page.tsx` = 1; o commit `test(03-23)` vem antes do `feat(03-23)`.

## Known Stubs

Nenhum.

## Threat Flags

Nenhum. T-03-70 mitigado (cor validada como inteiro, vira hex antes do `fill`, sem `style`); T-03-71 aceito como no plano; T-03-SC: nenhum pacote novo.

## Self-Check: PASSED

- `apps/web/components/conta/insignia.tsx`, `nota-dono.tsx`, `apps/web/app/membros/[handle]/{loading,layout,carregar}.ts*`: existem.
- Commits `a0e1501` e `57126a1`: presentes no histórico.
