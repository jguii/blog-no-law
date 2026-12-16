---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 25
subsystem: ui
tags: [painel-de-papeis, insignias, responsivo, 320px, axe, loading, nextjs, playwright, auth-05, auth-06]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-15 (FormInsigniasView, abas Insígnias e Histórico, e2e/painel-discord.spec.ts), 03-24 (loading.tsx do painel, Opcao, padrão de medição de largura), 03-14 (NavPainel, DialogoGerenciar montado só aberto)"
provides:
  - "Botão 'Salvar insígnias' repetido acima da lista com mais de 12 cargos (mesmo <form>), com a frase de resultado nas duas barras"
  - "Estado 'Nenhum cargo ainda' (h3 + texto apontando para Ressincronizar), sem formulário"
  - "loading.tsx das abas Insígnias e Histórico ('Carregando…', role=status)"
  - "3 E2E novos: 13 cargos de 100 caracteres, backstop de 320px nas três abas e dois temas, e estado vazio mais axe das duas abas em 1280px e 390px nos dois temas"
affects: [03-16]

actuals:
  tokens: 4850
  tasks: 1
  commits: 2
plan_head_before: 573a0e3ac0dcd280cf03b8c7b5f4d5aea81013ee
commits: 2
plan_head_after: eeacf51dc2870ca8eb300724564b7a06b1133bfa

tech-stack:
  added: []
  patterns:
    - "Barra de salvar repetida: a frase de resultado sai nas duas barras, mas só a de baixo (que sempre existe) é role=status/alert; a de cima é aria-hidden, para o leitor de tela não anunciar duas vezes"
    - "Backstop de largura medido contra o limite do conteúdo do card (right menos padding-right), porque o Card tem overflow-hidden e esconde o estouro da rolagem da página"
    - "loading.tsx por aba só com o role=status (o card e a navegação são do layout), como o do painel"

key-files:
  created:
    - apps/web/app/admin/papeis/insignias/loading.tsx
    - apps/web/app/admin/papeis/insignias/loading.test.tsx
    - apps/web/app/admin/papeis/historico/loading.tsx
    - apps/web/app/admin/papeis/historico/loading.test.tsx
  modified:
    - apps/web/components/admin/form-insignias.tsx
    - apps/web/components/admin/form-insignias.test.tsx
    - apps/web/e2e/painel-discord.spec.ts

key-decisions:
  - "A frase de resultado do salvar aparece nas duas barras quando o botão é repetido (quem salva pelo de cima a vê sem rolar), mas só a de baixo é role=status/alert; a de cima é aria-hidden"
  - "Os loading.tsx das duas abas dizem 'Carregando…' (literal do critério de aceite) e não repetem o card, que é do layout (mesma decisão do 03-24)"
  - "O estado vazio usa h3 text-body font-bold, igual a 'Ninguém encontrado' do 03-24"
  - "Nenhuma mudança de CSS foi preciso para 320px: a navegação já usava flex-wrap e o backstop passou no RED"

requirements-completed: [AUTH-06, AUTH-05]

coverage:
  - id: D1
    description: "Backstop E12: com 13 cargos de nome de 100 caracteres, 'Salvar insígnias' aparece antes e depois da lista, os dois enviam o mesmo formulário (o do topo grava duas caixas, o de baixo grava a terceira) e com 12 cargos é um botão só"
    requirement: AUTH-06
    verification:
      - kind: e2e
        ref: "apps/web/e2e/painel-discord.spec.ts#Com 13 cargos de nome longo o botão do topo salva o mesmo formulário que o de baixo (E12)"
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/form-insignias.test.tsx (FormInsigniasView com muitos cargos)"
        status: pass
    human_judgment: false
  - id: D2
    description: "D-15: sem nenhum cargo lido a aba Insígnias mostra o h3 'Nenhum cargo ainda' e o texto que aponta para Ressincronizar, sem formulário, lista nem botão de salvar"
    requirement: AUTH-06
    verification:
      - kind: e2e
        ref: "apps/web/e2e/painel-discord.spec.ts#Sem cargo lido a aba Insígnias diz 'Nenhum cargo ainda'; com cargos, Insígnias e Histórico passam no axe..."
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/form-insignias.test.tsx (FormInsigniasView sem nenhum cargo)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Backstop E14: em 320px, logado como admin, as três pílulas quebram em mais de uma linha e tudo cabe no conteúdo do card, sem rolagem lateral, nas três abas e nos dois temas (aba Insígnias com 13 cargos de 100 caracteres)"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/painel-discord.spec.ts#Backstop E14: em 320px as três pílulas e as três abas cabem sem rolagem lateral nos dois temas"
        status: pass
    human_judgment: false
  - id: D4
    description: "Abas Insígnias (estado vazio e com 13 cargos) e Histórico sem violação do axe nos dois temas, em 1280px e 390px; loading.tsx das duas abas com 'Carregando…' em role=status"
    requirement: AUTH-06
    verification:
      - kind: e2e
        ref: "apps/web/e2e/painel-discord.spec.ts#Sem cargo lido a aba Insígnias diz 'Nenhum cargo ainda'; com cargos, Insígnias e Histórico passam no axe..."
        status: pass
      - kind: unit
        ref: "apps/web/app/admin/papeis/insignias/loading.test.tsx; apps/web/app/admin/papeis/historico/loading.test.tsx"
        status: pass
    human_judgment: false
  - id: D5
    description: "Aparência das três abas nos dois temas e em telas reais, e a lista com as dezenas de cargos do servidor real do clã (nomes e cores reais)"
    verification: []
    human_judgment: true
    rationale: "O axe e as medições provam acessibilidade e que nada estoura, não a qualidade visual nem o servidor real; conferir no UAT do 03-16"

duration: 14min
completed: 2026-12-16
status: complete
---

# Phase 03 Plan 25: Bordas das abas Insígnias e Histórico Summary

**Com mais de 12 cargos a aba Insígnias repete o "Salvar insígnias" acima da lista (mesmo formulário, resultado visível nas duas barras), sem cargo lido mostra "Nenhum cargo ainda" apontando para Ressincronizar, as duas abas ganharam `loading.tsx`, e o painel inteiro é provado sem rolagem lateral em 320px e sem violação do axe nos dois temas.**

## Performance

- **Duration:** ~14 min
- **Started:** 2026-12-16T04:33:54Z
- **Completed:** 2026-12-16T04:48Z (aprox.)
- **Tasks:** 1 (tracer, RED antes de GREEN)
- **Files:** 7 no diff (4 criados, 3 alterados), sem pacote novo

## Accomplishments

- **Botão repetido (E12):** `FormInsigniasView` acima de 12 cargos (`LIMITE_PARA_REPETIR_BOTAO`) põe uma `BarraDeSalvar` acima da lista e outra depois; as duas estão no mesmo `<form onSubmit>`. Com 12 ou menos, um botão só. Pendente, os dois dizem "Salvando…" e ficam desabilitados. O E2E marca duas caixas e salva pelo botão de cima, recarrega e confere as duas gravadas, depois marca uma terceira e salva pelo de baixo (três gravadas).
- **Resultado visível sem rolar:** a frase "Insígnias salvas…" e a falha genérica saem nas duas barras (quem salva pelo de cima não precisa rolar para ver). Só a barra de baixo é `role="status"`/`role="alert"`; a de cima é `aria-hidden`, para o leitor de tela não anunciar duas vezes.
- **Estado vazio (D-15):** `SemCargos` com o `h3` "Nenhum cargo ainda" e "O bot ainda não leu os cargos do servidor. Use Ressincronizar para buscar agora.", sem `<form>`, lista nem botão.
- **`loading.tsx` das duas abas:** "Carregando…" em `role="status"`, sem repetir o card (que é do layout, como no 03-24).
- **Backstop E14 (320px):** nas três abas e nos dois temas, com 13 cargos de 100 caracteres, histórico e pessoas no banco: pílulas em mais de uma linha, todas dentro do conteúdo do card (lado direito medido de cada elemento) e `scrollWidth <= innerWidth`. Já passava no RED: a navegação já era `flex-wrap`, então **nenhum CSS mudou**.
- **Axe (item do 03-15):** Insígnias vazia, Insígnias com 13 cargos (dois botões) e Histórico, nos dois temas, em 1280px e 390px (12 passadas, um login só), sem violação.
- **Verificação:** web lint, typecheck e Vitest limpos (51 arquivos, 729 testes). E2E em invocações separadas, cada uma com `E2E_LOCAL_OK`: `painel-discord` (8 passaram, 8 pulados por viewport), `papeis` (18 passaram, 18 pulados), `identidade` (38 passaram, 6 pulados).

## Task Commits

1. **Task 1 RED:** `1e46b2e` test(03-25): unidade (13 cargos, 12 cargos, 0 cargos, nome longo, loading das duas abas) e 3 E2E
2. **Task 1 GREEN:** `eeacf51` feat(03-25): botão repetido, estado vazio e os dois `loading.tsx`

REFACTOR: nenhum commit separado (Prettier, lint e typecheck sem pendência).

## TDD Gate Compliance

`test(03-25)` (`1e46b2e`) precede `feat(03-25)` (`eeacf51`).

- **RED (E2E, evidência de asserção):** 2 dos 3 E2E novos falharam por asserção do comportamento planejado, em duas rodadas idênticas (6 passaram, 2 falharam). "13 cargos": `getByRole('button', { name: 'Salvar insígnias' })` com `Expected: 2, Received: 1`. "Sem cargo lido": `getByRole('heading', { level: 3, name: 'Nenhum cargo ainda' })` "element(s) not found" (a aba mostrava a lista vazia com o botão). Avaliação semântica: o alvo executou e falhou na asserção planejada, pelo motivo certo.
- **RED (unidade):** 5 testes de `form-insignias.test.tsx` falharam por asserção (2 botões esperados e 1 recebido; sem `<h3>` "Nenhum cargo ainda"; `<form` presente com 0 cargos). Os dois `loading.test.tsx` falharam por carga (`Cannot find module './loading'`), evidência de carga e não de asserção, como no 03-14, 03-15 e 03-24.
- **Já verdes no RED (sem RED real, caracterização/backstop):** o E2E de 320px (E14) e, na unidade, "12 cargos é um botão só", "resultado e alerta uma vez só" e "nome longo só como texto, sem `style`". A navegação em 320px já cabia desde o 03-15; o teste existe para proteger isso.
- O `next build` faz typecheck dos testes, então na rodada de E2E do RED os dois `loading.test.tsx` ficaram fora da árvore por um instante (devolvidos antes do commit), como nos planos anteriores.
- Não passei os registros pelo `gsd_run check tdd-red-evidence`: o plano não é `type: tdd` e a saída do Playwright (reporter `list`) não é um dos formatos que o classificador lê.

## Decisions Made

- **Frase de resultado nas duas barras, anúncio só na de baixo.** O plano diz só "botão repetido", mas o objetivo é salvar sem rolar até o fim: se a frase de sucesso/falha só saísse no fim da lista, quem salva pelo de cima não veria nada. A cópia de cima é `aria-hidden`; os locators que querem a frase usam `getByRole('status')` (a de cima não entra).
- **`loading.tsx` com "Carregando…", sem card.** O critério de aceite pede o texto literal "Carregando…"; o card e a navegação são do layout (mesma decisão do 03-24), então o arquivo só mostra o `role="status"`. O `loading.tsx` de `app/admin/papeis/` continua valendo para a aba Pessoas e para a primeira carga; os das abas cobrem a troca entre elas.
- **Sem mudança de CSS para 320px.** O RED do backstop passou: a navegação já quebra em linha e nenhum elemento do painel passa do conteúdo do card, nem com nome de cargo de 100 caracteres sem espaço.

## Deviations from Plan

### Auto-fixed Issues

Nenhum desvio de regra (1 a 3).

### Escolhas de implementação (desvios do texto do plano)

**1. Frase de resultado repetida (`aria-hidden`) na barra de cima.** Ver "Decisions Made". Arquivo: `form-insignias.tsx`. Cobertura: unidade (um `role="status"` e um `role="alert"` mesmo com dois botões) e E2E (`getByRole('status')`).

**2. O E2E de 320px afirma que as pílulas quebram em mais de uma linha**, além de caberem (o plano diz "quebrando em linha"). Passou, então o `flex-wrap` do `NavPainel` está de fato em ação em 320px.

**3. Logins por rodada:** os 3 E2E novos entram uma vez cada como admin de bootstrap; `painel-discord.spec.ts` passa de 5 para 8 logins desse `sub` por rodada (limite de 20 por minuto) e rodou sem bater no limite. Nada de `--repeat-each`.

---

**Total deviations:** 0 auto-fixed + 3 escolhas de implementação. **Impacto:** nenhum no escopo funcional.

## Issues Encountered

- O primeiro rascunho do E2E dos 13 cargos usava `getByText('Insígnias salvas…')`, que com a frase nas duas barras daria dois elementos (strict mode do Playwright). Corrigi antes do commit do RED, trocando por `getByRole('status').filter({ hasText })`; os E2E antigos (12 cargos ou menos) seguem com `getByText`, pois só têm uma cópia.
- `prettier --check apps/web` aponta 2 arquivos de `apps/web/.impeccable/` que já estavam assim e não são deste plano (fora de escopo, não corrigidos).

## Known Stubs

Nenhum.

## Threat Flags

Nenhum novo. T-03-74 mitigado: nome de cargo entra só como texto JSX (escapado), a acomodação do nome longo é só por classe (`[overflow-wrap:anywhere]`), `grep -c "style="` = 0 em `form-insignias.tsx` e `historico/page.tsx`, e o E2E de 13 cargos de 100 caracteres confere que o nome chega inteiro à tela. T-03-SC: nenhum pacote novo (`package.json` sem mudança).

## Next Phase Readiness

- **03-16 (UAT):** conferir com o servidor real do clã a lista de cargos (dezenas, nomes e cores reais) e a aparência das três abas nos dois temas e em tela estreita real; o botão repetido e o 320px estão cobertos por teste automático, a aparência não.
- Quem escrever E2E da aba Insígnias com mais de 12 cargos: a frase de resultado existe duas vezes no DOM (uma `aria-hidden`); use `getByRole('status')`/`getByRole('alert')`, não `getByText`.

## Self-Check: PASSED

- Arquivos: `insignias/loading.tsx`, `insignias/loading.test.tsx`, `historico/loading.tsx`, `historico/loading.test.tsx` existem; `grep -c "Carregando…"` = 1 em cada `loading.tsx`; `grep -c "style="` = 0 em `form-insignias.tsx` e `historico/page.tsx`; `grep -c "Nenhum cargo ainda"` em `form-insignias.tsx` = 1 (baseline 0).
- Commits `1e46b2e` (test) e `eeacf51` (feat) no histórico, `test(03-25)` antes de `feat(03-25)`.
- Web lint, typecheck e `vitest` (729 testes) verdes; `painel-discord`, `papeis` e `identidade`, cada um numa invocação: `E2E_LOCAL_OK`. Nenhum pacote novo.
