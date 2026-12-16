---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 12
subsystem: auth
tags: [nextjs, supabase-ssr, proxy, playwright, tdd, noindex]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-19 callback redirects to /entrar/conferindo; 03-09 conferirSessaoNaApi, sessaoVerificada, supabaseServer; 03-10 /api/sair Origin check"
provides:
  - "/entrar/conferindo (tela de espera S5) e POST /api/sessao/conferir (teto de 60 s, maxDuration 90)"
  - "Conferindo / criarConferencia (cliente: um POST, sempre navega)"
  - "proxy.ts do Next 16 renovando a sessão em /entrar e /admin/*"
  - "X-Robots-Tag noindex em /entrar/:path* e /admin/:path*"
affects: [03-13, 03-22, painel de papéis /admin/papeis]

actuals:
  tokens: 14000
  tasks: 3
  commits: 6
plan_head_before: 11c872a0f0d448e5f8c663eb4dc20728ca39d99a
commits: 6
plan_head_after: c22edab56e3d8b062b942ab4d2a084b0ae3b24ba

tech-stack:
  added: []
  patterns:
    - "Runner idempotente (criarConferencia) separado do componente para testar sem DOM no Vitest em ambiente node"
    - "proxy.ts recria NextResponse.next({ request }) a cada setAll e regrava os cookies com as options do helper"

key-files:
  created:
    - apps/web/app/entrar/conferindo/page.tsx
    - apps/web/components/conta/conferindo.tsx
    - apps/web/components/conta/conferindo.test.tsx
    - apps/web/app/api/sessao/conferir/route.ts
    - apps/web/proxy.ts
    - apps/web/proxy.test.ts
    - apps/web/e2e/conferindo.spec.ts
  modified:
    - apps/web/lib/security-headers.ts
    - apps/web/lib/security-headers.test.ts
    - apps/web/vitest.config.ts
    - docs/bdd/login.feature.md

key-decisions:
  - "O destino que o cliente recebe é validado por uma checagem local (começa com / e não com //, sem barra invertida), não por caminhoSeguro, porque a rota devolve /entrar?erro=... e caminhoSeguro transforma /entrar* em /"
  - "Quem chega pela espera recebe o aviso como primeiro login (avisoDoLogin com primeiroLogin: true)"

requirements-completed: [AUTH-01, AUTH-04]

duration: 75min
completed: 2026-12-11
status: complete
---

# Phase 03 Plan 12: Tela de espera da conferência, proxy de sessão e noindex Summary

**Login que sobrevive à API dormindo: `/entrar/conferindo` refaz a conferência por `POST /api/sessao/conferir` (60 s, nunca prende), `proxy.ts` renova a sessão do Supabase em `/entrar` e `/admin/*`, e conta e painel saem com `X-Robots-Tag: noindex, nofollow`.**

## Accomplishments

- Tracer: com o Discord falso lento (9 s, acima dos 8 s do callback), o login passa por `/entrar/conferindo` ("Entrando…", status `role="status"`) e termina em `/regras` com o perfil como membro e o aviso de boas-vindas.
- Teto de 60 s: com o Discord lento por 70 s o E2E leva cerca de 66 s e a pessoa chega ao destino logada como comum com o alerta de Discord fora (a rota estourou o prazo de 60 s e gravou `discord-fora`); recusas e limite encerram a sessão e vão a `/entrar?erro=…`; sem sessão ⇒ `/entrar?erro=sessao`; `Origin` ausente ou de fora ⇒ 403.
- `proxy.ts` (matcher exato `['/entrar', '/admin/:path*']`): sem cookie `sb-` ou sem `authConfig()` não cria cliente; com cookie chama `getClaims()` e grava os cookies renovados na requisição e na resposta com as `options` do helper.
- `NOINDEX_ROUTES` ganhou `/entrar/:path*` e `/admin/:path*`; E2E confere `/entrar`, `/entrar/conferindo` e `/admin/papeis` (404) com o cabeçalho e `/sobre` sem ele.
- Cenários no `docs/bdd/login.feature.md`.

## TDD (RED/GREEN)

- **Task 1:** RED `b6d613e` (E2E falhou por heading "Entrando…" ausente: a rota ainda dava 404; avaliação semântica: o alvo executou e falhou na asserção planejada). GREEN `4bb7c37`.
- **Task 2:** RED `5e4092e` (4 testes unitários falharam nas asserções: rede falhando, resposta sem destino, destino de fora, duplo POST; os E2E de 70 s e de sessão ausente já passavam com a rota do tracer, que o plano manda escrever completa). GREEN `30536ea`.
- **Task 3:** RED `c16831b` (proxy.test.ts contra um esqueleto no-op de `proxy.ts` com matcher vazio: 3 falhas de asserção; 2 falhas em security-headers.test.ts). GREEN `c22edab`.
- REFACTOR: não houve necessidade.

## Task Commits

1. Task 1 (tracer): `b6d613e` test, `4bb7c37` feat
2. Task 2: `5e4092e` test, `30536ea` feat
3. Task 3: `c16831b` test, `c22edab` feat

## Deviations from Plan

**1. [Rule 3 - Blocking] `vitest.config.ts` não incluía `proxy.test.ts`**
- O projeto `unit` só pega `lib/`, `components/` e `app/`; sem o include o teste na raiz do web nunca rodava (passava em silêncio). Acrescentado `'proxy.test.ts'`. Arquivo fora de `files_modified`. Commit `c16831b`.

**2. [Rule 1 - Bug] Boas-vindas perdidas na segunda conferência**
- A primeira chamada do callback (abortada aos 8 s) ainda cria o perfil na API, então a chamada da tela de espera volta com `primeiroLogin: false` e o membro novo ficava sem o aviso de boas-vindas que o plano exige. A rota usa `avisoDoLogin({ ...dados, primeiroLogin: true })`. Efeito colateral aceito: um membro antigo que entra com a API lenta também vê as boas-vindas. Commit `4bb7c37`.

**3. [Rule 1 - Bug] Teste E2E de 70 s precisa de membro do servidor**
- O Discord falso só dorme para quem é membro do servidor; sem `membro` a conferência respondia na hora. O usuário do teste agora é membro, e o resultado esperado continua sendo "não vira membro" (o prazo estourou). Commit `30536ea`.

**4. [Ajuste de teste] `NOINDEX_ROUTES são /kit e /status` atualizado**
- O teste antigo comparava a lista exata `/kit,/status`; foi atualizado para a lista nova. Commit `c22edab`.

**5. Destino validado no cliente sem `caminhoSeguro`**
- `caminhoSeguro` troca `/entrar*` por `/`, o que quebraria `/entrar?erro=…`. Cliente usa checagem própria (começa com `/`, sem `//` nem `\`). Commit `30536ea`.

## Known Stubs

None. (O esqueleto no-op de `proxy.ts` existiu só no commit RED.)

## Threat Flags

None além do registrado: T-03-41 (Origin obrigatório, destino do `nl_next` via `caminhoSeguro`), T-03-42 (teto de 60 s, `maxDuration` 90, cliente sempre navega), T-03-43 (noindex), T-03-SC (nenhum pacote novo).

## Verification

- `pnpm --filter @blog/web lint`, `typecheck` e `test`: verdes (36 arquivos, 503 testes).
- `e2e/conferindo.spec.ts`: 6 passaram e 1 foi pulado de propósito no projeto mobile; `E2E_LOCAL_OK`.
- Rodada conjunta (`conferindo`, `login`, `navegacao`, `avisos`, `conta`, `status`, `erros`, `kit`, `paginas`): 87 passaram, 23 pulados (skips pré-existentes por projeto), `E2E_LOCAL_OK`.

## Self-Check: PASSED

Arquivos criados existem e os seis commits estão em HEAD (`git log 11c872a..HEAD`).
