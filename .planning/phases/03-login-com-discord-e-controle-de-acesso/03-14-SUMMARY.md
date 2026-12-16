---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 14
subsystem: ui
tags: [painel-de-papeis, admin, dialog, server-actions, nextjs, playwright, auth-05]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-07 (API /admin/pessoas, papel, publicacao; contratos @blog/shared/papeis), 03-10 (sessaoVerificada, /api/sair), 03-11 (aviso rebaixou), 03-12 (proxy /admin, noindex), 03-20 (throttle), 03-22 (Avatar com iniciais), 03-23 (SeloPapel)"
provides:
  - "/admin/papeis: layout, aba Pessoas e Server Actions mudarPapel e mudarPublicacao"
  - "carregarAdmin() com cache por requisição e decidirAcesso (só admin passa; o resto é a 404 do clã)"
  - "lib/admin.ts: frases puras do painel (rótulos, confirmações, resultados, erros, datas, origemPermitida)"
  - "DialogoGerenciar, DialogoView, ResultadoPainelProvider e MensagemResultado; NavPainel; ErroPainel"
  - "variante destructive do Button; helper de E2E definirPapel"
affects: [03-15, 03-24, 03-25]

actuals:
  tokens: 20600
  tasks: 2
  commits: 4
plan_head_before: 8fec31f0cacc49598aacd6ecb7adab5072ef9429
commits: 4
plan_head_after: b263bafe529d1fc169b978abfce51c158f1f1a20

tech-stack:
  added: []
  patterns:
    - "Diálogo nativo montado só quando aberto (showModal() uma vez, ref estável) em vez de N diálogos escondidos na tabela"
    - "DialogoView sem estado, tudo por props, para testar cada situação em Vitest no ambiente node"
    - "Server Action devolve irPara quando a pessoa perdeu o direito de estar na tela; o cliente recarrega a página inteira"
    - "generateMetadata que chama carregarAdmin() para o título do painel não vazar na 404"

key-files:
  created:
    - apps/web/app/admin/papeis/acesso.ts
    - apps/web/app/admin/papeis/acesso.test.ts
    - apps/web/app/admin/papeis/layout.tsx
    - apps/web/app/admin/papeis/page.tsx
    - apps/web/app/admin/papeis/actions.ts
    - apps/web/lib/admin.ts
    - apps/web/lib/admin.test.ts
    - apps/web/components/admin/nav-painel.tsx
    - apps/web/components/admin/erro-painel.tsx
    - apps/web/components/admin/dialogo-gerenciar.tsx
    - apps/web/components/admin/dialogo-gerenciar.test.tsx
    - apps/web/e2e/papeis.spec.ts
  modified:
    - apps/web/components/ui/button.tsx
    - apps/web/components/ui/button.test.tsx
    - apps/web/e2e/support/db.ts
    - docs/bdd/papeis.feature.md

key-decisions:
  - "A 404 do painel não pode carregar o título: o layout usa generateMetadata (que chama carregarAdmin e dá notFound) em vez de metadata estático com 'Papéis'"
  - "Sessão expirada, papel perdido e auto-rebaixamento devolvem irPara e o cliente faz window.location.assign: um redirect() de Server Action é navegação suave e deixaria o header (useSessao) e o aviso de uso único velhos"
  - "O diálogo só existe no DOM aberto (50 linhas não viram 50 diálogos), com showModal() uma única vez"
  - "Origem da requisição conferida na Server Action contra o SITE_URL, além da checagem nativa do Next"
  - "429 e demais falhas de /me são 'indisponivel', nunca 'negado' por engano; só 401, 403 e 404 viram a 404 do clã"

requirements-completed: [AUTH-05]

coverage:
  - id: D1
    description: "/admin/papeis responde a 404 do clã (sem título 'Papéis' nem navegação no HTML) para visitante, membro e moderador; só admin vê o painel"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Quem não é admin recebe a página não encontrada"
        status: pass
      - kind: unit
        ref: "apps/web/app/admin/papeis/acesso.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Aba Pessoas lista todos que entraram (papel, cargo do clã, publicação, última conferência) e o admin torna um membro moderador pelo diálogo, com confirmação, mensagem e linha de histórico; 'Membro' nunca é opção"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Admin torna um membro moderador com confirmação"
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/dialogo-gerenciar.test.tsx (papel D-07)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Bloqueio e desbloqueio da publicação com confirmação destructive; bloqueio desabilitado com a nota de D-08 para moderador e admin"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Admin bloqueia e desbloqueia a publicação de um membro, Bloqueio indisponível para moderador"
        status: pass
      - kind: unit
        ref: "apps/web/components/admin/dialogo-gerenciar.test.tsx (publicação D-08)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Nenhum caminho deixa o blog sem admin: radios desabilitados com a nota para o único admin, auto-rebaixamento vai para a capa com o aviso e o painel vira 404, e a corrida mostra o erro e mantém o admin"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Único admin, Admin rebaixa a si mesmo, Corrida do último admin"
        status: pass
      - kind: unit
        ref: "apps/web/lib/admin.test.ts (confirmacaoDe, mensagemErro, textoUnicoAdmin)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Sessão expirada na confirmação leva a /entrar?erro=sessao&next=/admin/papeis sem mudar nada; com a API fora o admin vê só a frase de erro com Recarregar, nunca o painel"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Sessão expirada leva para Entrar, Com a API fora o admin vê o erro do painel"
        status: pass
    human_judgment: false
  - id: D6
    description: "Painel e diálogo (gerenciar e confirmação) sem violação do axe nos dois temas, sem violação de CSP (identidade.spec) e sem pacote novo"
    requirement: AUTH-05
    verification:
      - kind: e2e
        ref: "apps/web/e2e/papeis.spec.ts#Painel e diálogo sem violação do axe; e2e/identidade.spec.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "Aparência final do painel e do diálogo (espaçamento, hierarquia, leitura do selo e das notas) nos dois temas"
    verification: []
    human_judgment: true
    rationale: "O axe e os testes provam acessibilidade e conteúdo, não a qualidade visual; tabela em < 1024px, cards e o backstop de 1024px são do 03-24"

duration: 26min
completed: 2026-12-16
status: complete
---

# Phase 03 Plan 14: Painel de papéis (aba Pessoas) Summary

**`/admin/papeis` só existe para admin (404 do clã para o resto, sem vazar nem o título): lista quem já entrou e, num `<dialog>` nativo com confirmação, dá e tira moderador/admin e bloqueia a publicação, sem nunca deixar o blog sem admin.**

## Performance

- **Duration:** 26 min
- **Started:** 2026-12-16T02:40:27Z
- **Completed:** 2026-12-16T03:07Z
- **Tasks:** 2 (Task 1 tracer, Task 2 regras), cada uma com RED antes de GREEN
- **Files:** 16 no diff (12 criados, 4 alterados)

## Accomplishments

- **Tracer (Task 1):** `carregarAdmin()` (cache por requisição) na página e no layout; a aba Pessoas com `<table>` de 6 colunas, o diálogo "Gerenciar {nome}" (radios "Sem papel extra", "Moderador", "Admin", sem "Membro"), confirmação com o foco em "Voltar" e a variante `destructive` do `Button`. A promoção grava a linha `role` de `none` para `moderator`.
- **Regras (Task 2):** bloqueio e desbloqueio com a nota de D-08; nota `role="note"` e radios desabilitados para o único admin (segunda chamada `?papel=admin`); estado pendente ("Salvando…", `aria-busy`, Esc ignorado); `ErroPainel` com "Recarregar" quando a API não responde; `lib/admin.ts` com todas as frases da UI-SPEC (8 confirmações, 6 resultados, erros) puras e testadas.
- **Segurança (T-03-47 a T-03-49):** 404 idêntica à do site para visitante, membro e moderador (E2E confere que o HTML não tem "Papéis" nem "Seções do painel"); Server Actions conferem Origin e sessão e a API segue autorizando; nenhum pacote novo.
- **Verificação:** web lint, typecheck e Vitest limpos (44 arquivos, 622 testes). E2E em uma rodada só (`papeis`, `identidade`, `conta`, `login`, `perfil`, `harness`, `avisos`, `conferindo`): 122 passaram, 52 pulados (mobile/desktop por desenho), `E2E_LOCAL_OK`.

## Task Commits

1. **Task 1 RED:** `664cab0` test(03-14): BDD de tela (13 cenários) e 3 E2E do tracer (falharam em "Papéis" não encontrado)
2. **Task 1 GREEN:** `24675fa` feat(03-14): painel, diálogo, ações e `destructive`
3. **Task 2 RED:** `bc6f3ea` test(03-14): unidade (`admin`, `dialogo-gerenciar`, `acesso`), 9 E2E novos e `definirPapel`
4. **Task 2 GREEN:** `b263baf` feat(03-14): bloqueio, último admin, erros e frases do painel

REFACTOR: nenhum commit separado; o código saiu enxuto (Prettier, lint e typecheck sem pendência).

## TDD Gate Compliance

`test(03-14)` precede `feat(03-14)` nas duas tarefas.

- **RED Task 1:** os 3 E2E falharam na asserção `heading "Papéis"` ("element(s) not found": a rota ainda era a 404 do site). Avaliação semântica: o alvo executou e falhou na asserção planejada.
- **RED Task 2:** 6 E2E falharam por asserção (diálogo sem seção Publicação, radios sem `disabled`, título "Deixar de ser admin?" ausente, erro do painel ausente). Os testes de unidade falharam por símbolo ausente (`Cannot find module './admin'`; `DialogoView`/`aoCancelar` não exportados), evidência de carga, não de asserção; a de asserção vem dos E2E. O `next build` faz typecheck dos testes, então a rodada de E2E do RED foi feita com os dois arquivos de unidade fora da árvore por um instante (devolvidos antes do commit).
- **Já verdes no RED (sem RED real):** "Sessão expirada" (a Task 1 já tinha a checagem de sessão), os 2 axe (guarda de regressão), `acesso.test.ts` e o teste do `destructive` do `Button` (escritos junto do código, caracterização).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] O diálogo reabria sozinho depois de fechar**
- **Found during:** Task 2 (E2E "bloqueia e desbloqueia", falhou 1 em 2 rodadas: o foco não voltava ao "Gerenciar")
- **Issue:** a ref do `<dialog>` era uma função nova a cada render e chamava `showModal()` quando `!open`. Um render entre `close()` e a remoção do nó (o contexto da mensagem muda) reabria o modal, que roubava o foco.
- **Fix:** ref estável com `useCallback` e um `useRef` que garante um único `showModal()`.
- **Files modified:** apps/web/components/admin/dialogo-gerenciar.tsx
- **Verification:** `--repeat-each=3` do spec: o teste de bloqueio passou nas 3 vezes; rodada final verde.
- **Committed in:** b263baf

**2. [Rule 1 - Bug] `redirect()` de Server Action deixa o header e o aviso velhos**
- **Found during:** Task 2 (E2E "rebaixa a si mesmo": o aviso "Você não é mais admin…" não aparecia)
- **Issue:** `redirect('/')` numa Server Action é navegação suave; o `useSessao()` do layout raiz só busca `/api/sessao` na montagem, então o aviso `nl_aviso=rebaixou` nunca era lido e o menu continuava com "Papéis".
- **Fix:** a ação devolve `irPara` (auto-rebaixamento, 401 e 403) e o cliente faz `window.location.assign(irPara)`. O plano diz `redirect(...)`; o destino, o cookie e o `erro=sessao&next=/admin/papeis` são os mesmos.
- **Files modified:** apps/web/app/admin/papeis/actions.ts, apps/web/components/admin/dialogo-gerenciar.tsx
- **Verification:** E2E "Admin rebaixa a si mesmo" (termina em `/` com o aviso, `/admin/papeis` vira 404) e "Sessão expirada" verdes.
- **Committed in:** b263baf

**3. [Rule 2 - Segurança] Título do painel vazava na 404**
- **Found during:** Task 1
- **Issue:** `metadata` estático com `title: 'Papéis'` no layout iria no `<title>` da 404 de quem não é admin (T-03-49: "sem título nem navegação").
- **Fix:** `generateMetadata` que chama `carregarAdmin()` (que dá `notFound()`) e só então define o título; o `noindex` continua por `robots` e pelo `X-Robots-Tag` do 03-12.
- **Files modified:** apps/web/app/admin/papeis/layout.tsx
- **Verification:** o E2E confere que o HTML da 404 não contém "Papéis".
- **Committed in:** 24675fa

**4. [Rule 2 - Segurança] Checagem de Origin explícita nas Server Actions**
- A instrução da execução pediu Origin e sessão no servidor; o plano só cita a checagem nativa do Next. `prepararAcao()` confere `Origin === SITE_URL` (`origemPermitida`, testada em unidade) antes da sessão; a API continua sendo quem autoriza. Committed in: b263baf.

**5. [Escolha de implementação] Diálogo montado só aberto; `DialogoView` e `aoCancelar` exportados**
- Com 2 pessoas, `getByTestId('dialogo-gerenciar')` já daria dois elementos (strict mode), e com 50 linhas seriam 50 diálogos escondidos. Como o ambiente de teste é `node`, a casca sem estado (`DialogoView`) recebe tudo por props e é testada com `renderToStaticMarkup`.

**6. [Ajustes menores]**
- `decidirAcesso` (pura) e `acesso.test.ts` foram acrescentados: 429 e 5xx viram "indisponível", só 401, 403 e 404 viram "negado".
- O estado "indisponível" do layout mostra um card com o `h1` "Painel indisponível" (não "Papéis").
- `ResultadoAcao` falha carrega `status` e `codigo` e a frase é montada no diálogo (que sabe o nome); a frase de resultado usa um `papelAnterior` enviado como campo oculto (só para o texto, nunca para autorizar).

---

**Total deviations:** 2 bugs, 2 de segurança, 2 de escolha de implementação. **Impacto:** nenhum no escopo; os dois bugs apareceram só no E2E real e foram corrigidos dentro do plano.

## Issues Encountered

- `--repeat-each=3` do `papeis.spec.ts` derrubou 2 testes com `erro=limite` no login: o admin de bootstrap é o mesmo `sub` em todos os testes e o limite de `POST /me/sessao` (03-20) é 20 por minuto. Não é bug do painel; rodar o spec uma vez (ou com pausa) não chega perto do limite.

## Known Stubs

Nenhum. O que falta no painel é escopo declarado de outros planos: busca, filtro, contagem, paginação, cards abaixo de 1024px, `loading.tsx` e o backstop de 1024px (03-24); abas "Insígnias" e "Histórico" (03-15); 320px com as três pílulas (03-25). Com menos de 1024px a tabela ainda não vira cards.

## Threat Flags

Nenhum novo. T-03-47 (404 para visitante, membro e moderador, na página e no layout), T-03-48 (Origin + sessão nas Server Actions, `SameSite=Lax`, API revalida) e T-03-49 (404 sem título nem navegação, noindex) mitigados e cobertos por E2E; T-03-SC: nenhum pacote novo (`radix-ui` = 0 em `package.json`).

## Next Phase Readiness

- 03-15 pode acrescentar "Insígnias" e "Histórico" em `ABAS_PAINEL` e reaproveitar `acesso.ts`, `ErroPainel` e `formatarDataHora`.
- 03-24 usa `textoContagem`, `rotuloPapel`, `rotuloCargoDoCla`, `rotuloPublicacao` e `TEXTO_ULTIMA_FALHOU` já prontos em `lib/admin.ts`, e troca a `<table>` por cards abaixo de 1024px.
- Dependências de runtime já existentes no harness: `definirPapel` em `e2e/support/db.ts` serve a qualquer E2E que precise montar um segundo admin sem passar pela API.

## Self-Check: PASSED

- Arquivos: os 12 criados e 4 alterados existem; `grep -c carregarAdmin` em `page.tsx` e `layout.tsx` >= 1; `value="member"` = 0; `radix-ui` = 0; `rebaixouASiMesmo` e `erro=sessao` em `actions.ts` >= 1; `lib/admin.ts` sem imports de servidor (0).
- Commits `664cab0`, `24675fa`, `bc6f3ea`, `b263baf` no histórico, `test(03-14)` antes de cada `feat(03-14)`.
- `pnpm --filter @blog/web` lint, typecheck e test verdes; E2E `E2E_LOCAL_OK`.
