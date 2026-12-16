---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 24
subsystem: ui
tags: [painel-de-papeis, admin, busca, paginacao, cards, responsivo, nextjs, playwright, axe, auth-05]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-14 (aba Pessoas, DialogoGerenciar, lib/admin.ts, destructive, definirPapel), 03-07 (GET /admin/pessoas, pessoasQuerySchema, POR_PAGINA), 03-23 (selo de papel, pares de contraste do perfil)"
provides:
  - "Aba Pessoas com busca por nome ou @, filtro por papel e 50 por página, tudo na URL (?q=&papel=&pagina=) e sem JavaScript"
  - "Contagem aria-live, estado vazio 'Ninguém encontrado' e paginação Anterior/Próxima que mantém q e papel"
  - "Tabela a partir de 1024px e cards com <dl> abaixo, 'Gerenciar' a 100% no card; loading.tsx do painel"
  - "components/ui/campos.tsx (CampoBusca, CampoSelect, Opcao) e lerFiltros/hrefPessoas/queryPessoas em lib/admin.ts"
  - "Helper de E2E criarPessoas(n, opcoes) e os E2E de 51 pessoas, sem JavaScript, 1024px/390px e axe"
affects: [03-15, 03-25]

actuals:
  tokens: 12775
  tasks: 1
  commits: 2
plan_head_before: 4beeeb7bb967ff15e2214a68fe966843343c02de
commits: 2
plan_head_after: e19d6762c261f5067b4385a4d4fa2b06f46831a1

tech-stack:
  added: []
  patterns:
    - "Formulário GET nativo (<form method=get role=search>) com a página como única fonte do estado: filtros e página moram na URL"
    - "Tabela e cards no mesmo HTML, escolhidos por CSS (hidden lg:table / lg:hidden): o display:none sai da árvore de acessibilidade, então cada pessoa é lida uma vez"
    - "Backstop de largura medido pelo lado direito de cada elemento (o Card tem overflow-hidden e esconde o estouro da rolagem da página)"
    - "key no <form> da página para os campos (defaultValue) refletirem a URL depois de 'limpe a busca'"

key-files:
  created:
    - apps/web/components/ui/campos.tsx
    - apps/web/components/ui/campos.test.tsx
    - apps/web/components/admin/lista-pessoas.tsx
    - apps/web/components/admin/lista-pessoas.test.tsx
    - apps/web/app/admin/papeis/loading.tsx
    - apps/web/app/admin/papeis/loading.test.tsx
  modified:
    - apps/web/app/admin/papeis/page.tsx
    - apps/web/components/admin/dialogo-gerenciar.tsx
    - apps/web/lib/admin.ts
    - apps/web/lib/admin.test.ts
    - apps/web/lib/contrast.test.ts
    - apps/web/components/ui/button.test.tsx
    - apps/web/e2e/support/db.ts
    - apps/web/e2e/papeis.spec.ts

key-decisions:
  - "A troca para cards continua em 1024px: com nome de 100 caracteres, @ de 32 e 'A última tentativa falhou', as 6 colunas cabem sem estourar o card em 1024px (medido), então a regra de subir para 1152px não foi usada"
  - "O <form role=search> mora na page.tsx (critério de aceite) e os campos em CamposDoFiltro; o texto do formulário é do servidor e funciona sem hidratação"
  - "Página além da última (URL editada) redireciona para a última em vez de mostrar uma lista vazia com contagem > 0"
  - "lerFiltros devolve valores válidos em vez de 400: papel fora do enum vira 'todos', página inválida vira 1, busca é cortada em 64 e a página tem teto de 100 000"

requirements-completed: [AUTH-05]

coverage:
  - id: D1
    description: "Aba Pessoas com busca por nome ou @, filtro por papel (6 opções) e 50 por página na URL, sem JavaScript; a página 2 mantém q e papel e os campos refletem a URL"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Com 51 pessoas a lista tem 50 por página e a página 2 mantém a busca e o papel"
        status: pass
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Sem JavaScript a busca e o filtro funcionam pela URL"
        status: pass
      - kind: unit
        ref: "apps/web/lib/admin.test.ts (lerFiltros, hrefPessoas); components/admin/lista-pessoas.test.tsx (CamposDoFiltro, PaginacaoPessoas)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Contagem aria-live ('1 pessoa', '{n} pessoas', '{n} de {total} pessoas'), paginação que some com 50 ou menos e estado vazio 'Ninguém encontrado' com o link 'limpe a busca'"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Contagem em 1 e 50 pessoas sem paginação e filtro por papel; #Busca por @, sem resultado e curingas"
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/lista-pessoas.test.tsx (ContagemPessoas, SemResultado, PaginacaoPessoas)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Backstop E9: em 1024px as 6 colunas cabem sem rolagem lateral (nome de 100 caracteres, @ de 32, última tentativa que falhou); em 1023px e 390px a lista vira cards com <dl> e 'Gerenciar' a 100%"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Em 1024px a tabela cabe sem rolagem lateral e abaixo disso a lista vira cards"
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/lista-pessoas.test.tsx (TabelaPessoas, CartoesPessoas)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Variante destructive com teste próprio e os dois pares de contraste (5,92 e 8,62) no teste de contrato; loading.tsx com role=status e 'Carregando o painel…'"
    requirement: AUTH-05
    verification:
      - kind: unit
        ref: "apps/web/lib/contrast.test.ts#pares do botão destructive; components/ui/button.test.tsx; app/admin/papeis/loading.test.tsx"
        status: pass
    human_judgment: false
  - id: D5
    description: "Lista, filtros, paginação e estado vazio sem violação do axe nos dois temas, em 1024px e 390px, com o diálogo aberto e fechado; CSP limpa (identidade.spec)"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Lista de pessoas em 1024px e 390px sem violação do axe nos dois temas; e2e/identidade.spec.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Aparência final da lista (filtros, cards, paginação e estado vazio) nos dois temas e em telas reais"
    verification: []
    human_judgment: true
    rationale: "O axe e as medições provam acessibilidade e que nada estoura, não a qualidade visual; conferir no UAT, junto com os 320px do 03-25"

duration: 30min
completed: 2026-12-16
status: complete
---

# Phase 03 Plan 24: Pessoas com busca, filtro, paginação e cards Summary

**A aba Pessoas do painel de papéis agora acha qualquer pessoa pelo nome, @ ou papel e pagina de 50 em 50 pela URL (formulário GET nativo, sem JavaScript), anuncia a contagem, mostra "Ninguém encontrado" e vira cards com `<dl>` abaixo de 1024px, onde a tabela de 6 colunas cabe sem estourar mesmo com nome de 100 caracteres.**

## Performance

- **Duration:** 30 min
- **Started:** 2026-12-16T03:03Z
- **Completed:** 2026-12-16T03:34Z
- **Tasks:** 1 (tracer, RED antes de GREEN)
- **Files:** 14 no diff (6 criados, 8 alterados)

## Accomplishments

- **Filtros e paginação pela URL:** `<form method="get" role="search">` na página (aria-label "Filtrar pessoas") com `CampoBusca` ("Buscar por nome ou @", 44px, rótulo visível, `maxlength` 64), `CampoSelect` ("Papel", 6 opções) e o botão "Filtrar pessoas". `lerFiltros` passa q, papel e página pelos schemas do contrato e devolve o padrão no que não vale; `hrefPessoas` monta os links de "Anterior"/"Próxima" mantendo q e papel. A página além da última redireciona para a última.
- **Contagem e estado vazio:** `ContagemPessoas` com `aria-live="polite"` usa `textoContagem` do 03-14; `SemResultado` mostra o `h3` "Ninguém encontrado" e o link "limpe a busca" para `/admin/papeis`. O `key` do formulário faz o campo esvaziar quando a URL é limpa.
- **Dois layouts:** `TabelaPessoas` (`hidden lg:table`, `<caption class="sr-only">`, `th scope="col"`/`"row"`) e `CartoesPessoas` (`<ul class="lg:hidden">`, um `<li>` por pessoa com `<dl>` de 4 campos e "Gerenciar" a 100%). Nome e @ quebram em qualquer ponto; as demais colunas não quebram. O botão "Gerenciar" é o mesmo `DialogoGerenciar` do 03-14 (montado só aberto, strict mode do Playwright intacto).
- **Backstop E9 provado:** em 1024px, com nome de 100 caracteres sem espaço, @ de 32 e "A última tentativa falhou", o layout inteiro fica dentro da área do card; em 1023px e 390px já são cards, sem rolagem lateral.
- **Resto do plano:** `loading.tsx` ("Carregando o painel…", `role="status"`), `components/ui/campos.tsx` com `Opcao` pronto para o 03-15, pares do `destructive` no teste de contrato, helper `criarPessoas` e 6 E2E novos (9 no RED, depois fundidos por causa do limite de login).
- **Verificação:** web lint, typecheck e Vitest limpos (47 arquivos, 682 testes). E2E `papeis.spec.ts` + `identidade.spec.ts` em uma rodada: 56 passaram, 24 pulados (mobile por desenho), `E2E_LOCAL_OK`.

## Task Commits

1. **Task 1 RED:** `d0b509b` test(03-24): testes de unidade (filtros, campos, lista, loading, contraste, destructive), helper `criarPessoas` e 9 E2E novos
2. **Task 1 GREEN:** `e19d676` feat(03-24): busca, filtro, paginação, cards, campos e loading

REFACTOR: nenhum commit separado (Prettier, lint e typecheck sem pendência).

## TDD Gate Compliance

`test(03-24)` (`d0b509b`) precede `feat(03-24)` (`e19d676`).

- **RED, E2E (evidência de asserção):** 9 E2E novos falharam por asserção do comportamento planejado, e os 12 antigos seguiram verdes. Oito falharam em `getByTestId('contagem-pessoas')` / `getByLabel('Buscar por nome ou @')` "element(s) not found" (a lista ainda não tinha contagem, busca nem paginação). O do backstop falhou em `expect(tabela.maior).toBeLessThanOrEqual(tabela.limite)`: `Received: 1082`, `Expected: <= 975.5`, ou seja, a tabela do 03-14 estourava o card em 1024px com nome de 100 caracteres. `criarPessoas` já funcionou no RED (os testes chegaram à asserção). Avaliação semântica: o alvo executou e falhou na asserção planejada, pelo motivo certo.
- **RED, unidade:** `lib/admin.test.ts` falhou por asserção (`hrefPessoas is not a function`, `lerFiltros` idem); `campos.test.tsx`, `lista-pessoas.test.tsx` e `loading.test.tsx` falharam por carga (`Cannot find module`), evidência de carga e não de asserção, como no 03-14; a de asserção vem dos E2E. O `next build` faz typecheck dos testes, então na rodada de E2E do RED os quatro arquivos de unidade ficaram fora da árvore por um instante (devolvidos antes do commit).
- **Já verdes no RED (sem RED real):** os pares do `destructive` em `contrast.test.ts` e o teste novo do `Button` (caracterização: o token e a variante já existiam desde o 03-14/Fase 2) e os 12 E2E anteriores.

## Decisions Made

- **Breakpoint fica em 1024px.** O plano previa subir a troca para cards para 1152px se a tabela não coubesse. Cabe (medido no pior caso), então não subiu.
- **O formulário de filtro está em `page.tsx`.** O critério de aceite pede `role="search"` em `page.tsx`; o formulário (GET para a própria rota) fica lá e os campos em `CamposDoFiltro` (`lista-pessoas.tsx`).
- **URL ruim vira padrão, não erro.** `lerFiltros` corta a busca em 64, volta papel inválido para `todos` e página inválida para 1, e limita a página a 100 000 (a API recebe no máximo um deslocamento de 5 milhões de linhas).
- **Teste de largura mede o lado direito de cada elemento**, não só a rolagem da página: o `Card` tem `overflow-hidden`, então um estouro seria cortado e a rolagem da página daria 0.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] @ longo estourava a coluna Pessoa**
- **Found during:** Task 1 (RED do backstop: tabela com lado direito em 1082 contra limite de 975,5 em 1024px)
- **Issue:** o `@handle` (até 32 caracteres) não quebrava; com a coluna Pessoa espremida pelas outras cinco, a tabela passava do card.
- **Fix:** o `@handle` ganhou `[overflow-wrap:anywhere]`, como o nome (a UI-SPEC E9 pede quebra em qualquer ponto na coluna Pessoa).
- **Files modified:** apps/web/components/admin/lista-pessoas.tsx
- **Verification:** E2E do backstop (1024px) verde com nome de 100 e @ de 32 caracteres.
- **Committed in:** e19d676

**2. [Rule 2 - Robustez] Página além da última e parâmetros de URL absurdos**
- **Found during:** Task 1
- **Issue:** `?pagina=999` mostraria "51 pessoas" com a lista vazia; `?pagina=99999999999` e `?q=` gigante iriam direto à API (T-03-72).
- **Fix:** `lerFiltros` normaliza tudo pelo contrato (teto de 100 000 e busca em 64) e a página redireciona para a última quando `itens` vem vazio com `totalFiltrado > 0`.
- **Files modified:** apps/web/lib/admin.ts, apps/web/app/admin/papeis/page.tsx
- **Verification:** testes de unidade de `lerFiltros`/`hrefPessoas`.
- **Committed in:** e19d676

**3. [Rule 2 - Texto] Estado vazio só com o filtro de papel**
- **Issue:** a copy da UI-SPEC ("Ninguém com esse nome ou @… limpe a busca") não faz sentido quando só há filtro de papel e nenhum texto.
- **Fix:** nesse caso o texto é "Ninguém com esse papel entrou no blog ainda. Experimente outro papel ou limpe o filtro." (mesmo link para `/admin/papeis`). Com busca, vale a copy exata da UI-SPEC.
- **Files modified:** apps/web/components/admin/lista-pessoas.tsx
- **Committed in:** e19d676

### Escolhas de implementação (desvios do texto do plano)

**4. `loading.tsx` sem um segundo card.** O plano diz "mostra o card e 'Carregando o painel…'". O card (faixa, `h1` "Papéis" e navegação) é do `layout.tsx`, que envolve o `loading.tsx` do mesmo segmento; repetir `Card` aninharia dois cards. O `loading.tsx` mostra só o `role="status"` dentro do card do layout. Como o layout espera `carregarAdmin()`, a primeira carga ainda não mostra a casca antes da resposta de `/me`; cobrir isso exigiria um `loading.tsx` acima do layout (escopo do 03-15/03-25, se fizer falta).

**5. Cards: o selo do papel vai na linha "Papel" do `<dl>`, não no cabeçalho.** A UI-SPEC põe o selo no cabeçalho do card e "os mesmos 4 campos" no `<dl>` (Papel incluído), o que repetiria "Admin"/"Moderador" duas vezes. O `<dl>` tem Papel (selo ou texto), Cargo do clã, Publicação e Última conferência; o cabeçalho tem avatar, nome, "(você)" e @.

**6. Testes de E2E ajustados por limites do harness.**
- O E2E "sem JavaScript" aborta as requisições de `.js` em vez de usar `javaScriptEnabled: false`: com JS desligado o `fill` do Playwright trava (a primeira versão estourou o prazo de 30 s). O resultado prova o mesmo: só HTML do servidor e o formulário nativo.
- O admin de bootstrap é um único `sub` e `POST /me/sessao` aceita 20 por minuto: com testes separados a rodada bateu em `erro=limite` no último. Por isso "50 ou menos" + filtro por papel viraram um teste, "busca por @" + "sem resultado" + curingas outro, e o axe roda os dois temas num login só (`comTema` de novo antes de cada tema). O spec ficou com 18 logins por rodada.
- A conta do primeiro teste foi corrigida (admin + 50 = 51 pessoas; página 2 com 1 linha) e o teste de `maxLength` passou a aceitar `maxLength`/`maxlength` (o `renderToStaticMarkup` emite `maxLength`). Os dois ajustes entraram no GREEN.

---

**Total deviations:** 3 auto-fixed (1 bug, 2 robustez/texto) + 3 escolhas de implementação. **Impacto:** nenhum no escopo; o bug do `@` apareceu no RED do backstop e é exatamente o que o backstop existe para pegar.

## Issues Encountered

- `javaScriptEnabled: false` no Playwright trava `fill` (ver desvio 6). Não é bug do painel.
- Não rodei `--repeat-each` no `papeis.spec.ts` (limite de `POST /me/sessao`), como pedido.

## Known Stubs

Nenhum. Falta, por escopo declarado de outros planos: abas "Insígnias" e "Histórico" e `Opcao` em uso (03-15); 320px com as três pílulas e o resto do E2E de largura (03-25).

## Threat Flags

Nenhum novo. T-03-72 mitigado (`lerFiltros` passa q/papel/página pelo contrato antes de chamar a API, a API revalida e escapa os curingas do `ILIKE`; E2E confere que `%` não vira curinga). T-03-73 mitigado (a página só renderiza depois de `carregarAdmin()`, que dá a 404 antes de qualquer contagem). T-03-SC: nenhum pacote novo; `grep -c 'style='` = 0 em `page.tsx`, `campos.tsx`, `dialogo-gerenciar.tsx` e `lista-pessoas.tsx`.

## Next Phase Readiness

- 03-15 pode usar `Opcao` (radio/checkbox nativo de 44px com `accent-primary`) na aba Insígnias e `NavPainel` com as novas abas; `loading.tsx` de cada rota pode copiar o padrão daqui.
- 03-25 mede 320px; a tabela/cards já têm `data-testid` próprios (`painel-pessoas`, `cartoes-pessoas`, `cartao-pessoa`) e o helper `medirLargura` do spec serve de base.
- Cuidado para quem escrever E2E de papéis: com os dois layouts no HTML, `getByTestId('linha-pessoa')` é só da tabela e o botão "Gerenciar {nome}" visível é um só (o outro está em `display: none`), mas `getByText` sem escopo vê os dois.

## Self-Check: PASSED

- Arquivos: `campos.tsx`, `campos.test.tsx`, `lista-pessoas.tsx`, `lista-pessoas.test.tsx`, `loading.tsx` e `loading.test.tsx` existem; `grep -c 'role="search"' page.tsx` = 1; `grep -c "Carregando o painel…" loading.tsx` = 1; `style=` = 0 em `page.tsx`, `campos.tsx`, `dialogo-gerenciar.tsx` e `lista-pessoas.tsx`.
- Commits `d0b509b` (test) e `e19d676` (feat) no histórico, `test(03-24)` antes de `feat(03-24)`.
- Web lint, typecheck e `vitest` (682 testes) verdes; `papeis.spec.ts` + `identidade.spec.ts`: `E2E_LOCAL_OK`.
