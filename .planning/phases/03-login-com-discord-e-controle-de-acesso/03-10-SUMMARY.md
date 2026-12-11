---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 10
subsystem: auth
tags: [header, menu-conta, sessao, logout, csp, nextjs, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-09 (sessaoVerificada, cookieOptionsFor, callApi, BotaoEntrar, entrarComo), 03-19 (nl_conta, codificarConta/decodificarConta)"
provides:
  - "lib/sessao.ts: sessaoWebSchema, SessaoWeb, SessaoWebLogada, resolverSessao"
  - "GET /api/sessao (no-store) e POST /api/sair (mesma origem, signOut local)"
  - "components/conta: MenuConta, ContaItens, useSessao, Avatar"
  - "slot da conta no SiteHeader a partir de 768px; CSP img-src com cdn.discordapp.com"
  - "docs/bdd/conta.feature.md e e2e/conta.spec.ts"
affects: [03-11, 03-12, 03-13, 03-14, 03-22]

actuals:
  tokens: 21000
  tasks: 2
  commits: 5

key-files:
  created:
    - apps/web/lib/sessao.ts
    - apps/web/lib/sessao.test.ts
    - apps/web/app/api/sessao/route.ts
    - apps/web/app/api/sair/route.ts
    - apps/web/components/conta/menu-conta.tsx
    - apps/web/components/conta/menu-conta.test.tsx
    - apps/web/components/conta/avatar.tsx
    - apps/web/e2e/conta.spec.ts
    - docs/bdd/conta.feature.md
  modified:
    - apps/web/components/site-header.tsx
    - apps/web/components/site-header.test.tsx
    - apps/web/lib/security-headers.ts
    - apps/web/lib/security-headers.test.ts
    - apps/web/e2e/navegacao.spec.ts
    - apps/web/e2e/login.spec.ts
    - apps/web/e2e/support/login.ts
    - apps/web/e2e/support/db.ts
    - apps/web/app/auth/callback/route.ts

key-decisions:
  - "sessaoWebSchema é um objeto com safeParse/parse (não zod): o web não depende de zod direto; o ramo confirmado usa meResponseSchema do shared"
  - "resolverSessao recebe a conta já decodificada (conta) em vez do cookie bruto, para lib/sessao.ts poder ir ao bundle do cliente sem Buffer"
  - "Gatilho da conta usa <span class=sr-only>Menu da conta: </span> + nome (UI-SPEC) em vez de aria-label: o nome acessível é o mesmo e o rótulo visível entra nele"
  - "Avatar aceita só tamanhos fixos (32, 80, 96) mapeados para classes Tailwind: o teste do header proíbe style= inline"

requirements-completed: [AUTH-01, AUTH-02, AUTH-04]

duration: ~60min
completed: 2026-12-11
status: complete
commits: 5
plan_head_before: db4fec9de5e5c2cebbb346186ee2feb4cb9b37ae
plan_head_after: ac8365ef2dd010330a4735d180c0541b7ad70ab1
---

# Phase 03 Plan 10: Conta no header e Sair Summary

**Header do desktop com "Entrar com Discord" para visitante e avatar com menu (papel, Meu perfil, Papéis, Sair) para quem entrou, estado D-30 sem permissão inventada com a API dormindo, e `POST /api/sair` só do próprio site que limpa `sb-*` e `nl_conta` mesmo se o Supabase falhar.**

## Accomplishments

- Tracer: `GET /api/sessao` (`force-dynamic`, `no-store`) resolve `deslogado | logado confirmado | logado não confirmado`; `MenuConta` renderiza o espaço reservado 44x44 no servidor (sem salto) e troca no cliente; a CSP ganha só `https://cdn.discordapp.com` em `img-src`.
- Prova do D-25 / critério 1 do ROADMAP: os cookies `sb-…-auth-token` vencem a mais de 399 dias e um contexto novo só com os cookies de `expires !== -1` continua mostrando "Menu da conta: {nome}".
- Task 2: `/api/sair` (403 sem `Origin` do `SITE_URL`, 405 em GET, 303 para `/`), estado "Saindo…" provado no E2E, D-30 provado no web degradado (3202: só "Sair", sem papel) e cookie `sb-` adulterado vira "Entrar com Discord".
- Web: 33 arquivos / 469 testes unitários, lint, typecheck e Prettier verdes. E2E `conta`, `navegacao` e `login` juntos: 36 passaram, 14 pulados (mobile/desktop por desenho), `E2E_LOCAL_OK`; `harness.spec.ts`: 4 passaram, `E2E_LOCAL_OK`.

## Task Commits

1. Task 1 RED: `ad115a2` (test)
2. Task 1 GREEN (tracer): `f2dd1ee` (feat)
3. Task 2 RED: `7381924` (test)
4. Task 2 GREEN: `a566a60` (feat)
5. Correção do pool do E2E: `ac8365e` (fix)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Callback do login redirecionava para `localhost`, perdendo os cookies**
- **Found during:** Task 1 (E2E)
- **Issue:** `new URL(caminho, request.url)` no `app/auth/callback/route.ts`: o `next start -H 127.0.0.1` entrega `request.url` com host `localhost`, então o navegador terminava o login em `localhost:3200`, onde os cookies de `127.0.0.1` não valem; o header ficava "Entrar com Discord" depois do login. Os testes do 03-09/03-19 só olhavam o `pathname`, por isso nunca viram.
- **Fix:** os redirecionamentos do callback usam o `SITE_URL` como base (cai para `request.url` sem config).
- **Files modified:** apps/web/app/auth/callback/route.ts
- **Commit:** f2dd1ee

**2. [Rule 3 - Blocking] "Entrar com Discord" duplicado quebrava os locators do login**
- **Issue:** o header agora tem o próprio link, e `getByRole('link', { name: 'Entrar com Discord' })` virou ambíguo em `e2e/support/login.ts` e `e2e/login.spec.ts` (strict mode).
- **Fix:** locators escopados a `getByRole('main')`.
- **Commit:** f2dd1ee

**3. [Rule 3 - Blocking] `fecharBanco()` deixava o pool inutilizável para o spec seguinte do mesmo worker**
- **Issue:** `conta.spec.ts` fechava o pool no `afterAll`, e o `login.spec.ts` (mesmo worker) falhava com "Cannot use a pool after calling end".
- **Fix:** o pool em `e2e/support/db.ts` passa a ser criado sob demanda e recriado depois de fechado.
- **Commit:** ac8365e

**4. [Rule 3 - Blocking] `sessaoWebSchema` sem zod**
- O plano pede `sessaoWebSchema.parse`, mas o web não depende de zod direto (regra já vigente no 03-09/03-19) e `packages/shared` está com outro agente. O schema é um objeto com `safeParse`/`parse` escrito à mão que reaproveita `meResponseSchema` no ramo confirmado, e o ramo não confirmado descarta qualquer campo de papel. Coberto por teste de unidade.

### Observações sobre o TDD

- **RED parcial na Task 2:** o tracer já implementou os ramos D-30 (`resolverSessao`) e o `ContaItens` não confirmado, porque o menu precisa deles. Os testes de unidade da Task 2 portanto passaram assim que escritos (caracterização); o RED real da Task 2 foram os dois E2E de `/api/sair` (2 falhas observadas antes do GREEN).
- O RED do E2E do tracer não foi rodado antes do GREEN; só o RED de unidade (3 arquivos, 2 falhas + módulo ausente).
- O estado "Saindo…" não é observável por locators do Playwright (eles esperam a navegação terminar); o E2E registra o texto do botão pelo console da própria página 100 ms depois do `submit`, com a resposta atrasada em 800 ms.

## Known Stubs

Nenhum que impeça o objetivo. `/membros/@handle` e `/admin/papeis` (destinos de "Meu perfil" e "Papéis") ainda não existem: são dos planos 03-13 e 03-14, e o E2E só confere o `href`. O fallback de iniciais do `Avatar` e o teclado do menu (clique fora, Tab) são do 03-22 (o Esc já funciona). A conta no painel ☰ (mobile) é do 03-11.

## Threat Flags

Nenhum novo. Mitigações: T-03-35 (papel só com `GET /me` confirmado; testes de unidade e E2E em 3202), T-03-36 (`Origin` obrigatório, POST apenas, E2E com e sem `Origin` e GET), T-03-37 (`force-dynamic` e `no-store`), T-03-38 (`nl_conta` só exibe nome/avatar, validado pelo schema e pela CDN).

## Acceptance Checks

- `cdn.discordapp.com` em `security-headers.ts`; `storageState` e `expires !== -1` em `conta.spec.ts`; "fechar e reabrir o navegador" no BDD; `Entrar` fora da regex proibida de `navegacao.spec.ts`; `role="menu"` = 0 em `menu-conta.tsx`.
- `app/api/sair/route.ts`: `export async function POST` = 1, `GET` = 0, `origin` presente.
- Commits `test(03-10)` antes de cada `feat(03-10)`.

## Self-Check: PASSED

Arquivos e os 5 commits conferidos no branch `gsd/phase-03-login-com-discord-e-controle-de-acesso`.
