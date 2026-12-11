---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 09
subsystem: auth
tags: [supabase-ssr, pkce, discord, nextjs, cookies-httponly, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-01 (guard JWT), 03-03 (harness E2E: GoTrue + Discord falso), 03-05 (Privacidade), 03-06 (POST /me/sessao)"
provides:
  - "lib/supabase/server.ts: authConfig, cookieOptionsFor, SESSAO_COOKIE_MAX_AGE_S (34560000), supabaseServer, sessaoVerificada (getClaims)"
  - "lib/safe-next.ts: caminhoSeguro (D-23)"
  - "lib/api.ts: callApi e conferirSessaoNaApi"
  - "rotas /entrar, /entrar/iniciar e /auth/callback"
  - "BotaoEntrar (pagina, faixa, painel), DiscordIcon, ChevronDownIcon"
  - "e2e/support/login.ts: entrarComo"
affects: [03-10, 03-11, 03-12, 03-19]

actuals:
  tokens: 21000
  tasks: 2
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Sessão só em cookies httpOnly no servidor do Next (BFF); sem cliente Supabase no navegador"
    - "getClaims() autoriza; o access_token só é lido depois, para repassar à API"
    - "setSession logo após exchangeCodeForSession regrava o cookie sem provider_token"

key-files:
  created:
    - apps/web/lib/supabase/server.ts
    - apps/web/lib/supabase/server.test.ts
    - apps/web/lib/safe-next.ts
    - apps/web/components/conta/botao-entrar.tsx
    - apps/web/components/conta/botao-entrar.test.tsx
    - apps/web/app/entrar/page.tsx
    - apps/web/app/entrar/page.test.tsx
    - apps/web/app/entrar/iniciar/route.ts
    - apps/web/app/auth/callback/route.ts
    - apps/web/e2e/support/login.ts
    - apps/web/e2e/login.spec.ts
    - docs/bdd/login.feature.md
  modified:
    - apps/web/lib/api.ts
    - apps/web/components/icons.tsx

key-decisions:
  - "BotaoEntrar é um <a> (a rota de início faz o redirecionamento do servidor); sem destino explícito, o clique recalcula o href com window.location (caminho + busca)"
  - "callApi recebe o schema por um tipo estrutural SchemaDe<T> (safeParse), porque o web não depende de zod direto"
  - "/entrar aceita o next só via caminhoSeguro e redireciona quem já tem sessão válida"

requirements-completed: [AUTH-01, AUTH-04]

duration: ~35min
completed: 2026-12-11
status: complete
commits: 4
---

# Phase 03 Plan 09: Login com Discord no web Summary

**Membro clica em Entrar, passa pelo GoTrue e pelo Discord falso, volta para a página de origem com cookies de sessão httpOnly de 400 dias sem provider_token; `/entrar` completa com erros, nota de privacidade e o botão em três formatos.**

## Accomplishments

- Tracer (Task 1): E2E real contra GoTrue + Discord falso passou nos dois projetos (chromium e mobile): volta a `/sobre`, `clan_member = true`, cookies `sb-…-auth-token` `httpOnly`, `SameSite=Lax`, `expires` acima de 399 dias, `document.cookie` sem `sb-`, nenhum valor com `provider_token`.
- `cookieOptionsFor` declara `maxAge` 34560000 e o teste de unidade prova o `Set-Cookie` (`Max-Age`, `HttpOnly`, `Path=/`, `Secure`, `SameSite=lax`).
- Task 2: `/entrar` com as 4 frases de erro (`role="alert"` antes do botão), nota de privacidade, `noindex`, redirecionamento de quem já está logado; `BotaoEntrar` com estado pendente "Abrindo o Discord…" e `aria-disabled`.
- Web: 28 arquivos / 404 testes unitários, typecheck e lint verdes; Prettier limpo nos arquivos tocados.

## Task Commits

1. Task 1 RED: `f944629` (test)
2. Task 1 GREEN (tracer): `c114146` (feat)
3. Task 2 RED: `891d2db` (test)
4. Task 2 GREEN: `db1ec00` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] E2E local não sobe por porta 54329 ocupada**
- **Found during:** Task 1
- **Issue:** `scripts/e2e-local.sh` roda `docker compose up` e o Postgres de teste do plano 03-07 (projeto compose `blognolaw`) já ocupa a 54329.
- **Fix:** rodei uma cópia do script no scratchpad (sem o `compose up`, com `COMPOSE_PROJECT_NAME=blognolaw` para o `gotrue.sh` achar o container). O banco usado é o `blog_e2e`, separado do `blog_test` do outro plano. Nenhum arquivo do repositório mudou. Removi o container `gsd-wt-03-09-db-test-1` que o `compose up` falho deixou criado.

### Pendência de verificação (permissão negada)

- O E2E da Task 2 (axe de `/entrar` nos dois temas, desktop e 390px) **não foi executado**: a segunda execução do runner (mesma cópia do script, que a primeira vez rodou) foi negada pelo classificador de permissões do modo automático. Não contornei. O spec do axe está commitado em `apps/web/e2e/login.spec.ts`; falta rodar `bash scripts/e2e-local.sh e2e/login.spec.ts` (com o Postgres de teste livre) e conferir `E2E_LOCAL_OK`.

### Observação sobre o RED

Os dois REDs falham por módulo ausente (`server.ts`, `botao-entrar.tsx`) e por asserções de conteúdo da página (alerta, nota, botão, redirecionamento). O RED do E2E do tracer não foi rodado antes do GREEN (só o de unidade); o GREEN do E2E passou.

## Known Stubs

Nenhum stub que impeça o objetivo. Os desfechos detalhados do callback (aviso do primeiro login, `nl_conta`, limite, API lenta) são do 03-19 por desenho do plano: no tracer qualquer falha vai a `/entrar?erro=falha`.

## Threat Flags

Nenhum. Mitigações aplicadas: T-03-30 (`caminhoSeguro` + `redirectTo` do `SITE_URL`), T-03-31 (httpOnly, sem cliente no navegador, E2E confere `document.cookie`), T-03-32 (`setSession`, E2E decodifica cookies), T-03-34 (`getSession` só em `lib/supabase/server.ts`).

## Acceptance Checks

- `httpOnly: true` e `maxAge: SESSAO_COOKIE_MAX_AGE_S` em `server.ts`; `34560000` no teste; `expires` no spec; `setSession` no callback.
- `grep -rln getSession` lista só `apps/web/lib/supabase/server.ts`.
- `docs/bdd/login.feature.md` tem 11 cenários; commits `test(03-09)` antes de cada `feat(03-09)`.
- `export function DiscordIcon` = 1; `lucide|react-icons|simple-icons` no package.json = 0.

## Self-Check: PASSED

Arquivos e os 4 commits conferidos no branch `gsd-wt-03-09`.

## Verificação posterior do orquestrador (2026-12-11)

O E2E do axe de `/entrar`, que não rodou na execução, foi rodado depois da junção com `bash scripts/e2e-local.sh e2e/login.spec.ts`. Ele falhou por um defeito do teste: `getByRole('alert')` também pegava o anunciador de rotas do Next (`#__next-route-announcer__`). O seletor foi filtrado pelo texto da caixa de erro (commit `fix(03-09)`). Resultado: 6 passaram, `E2E_LOCAL_OK`, e o axe ficou limpo nos dois temas, em desktop e mobile, com e sem erro.
