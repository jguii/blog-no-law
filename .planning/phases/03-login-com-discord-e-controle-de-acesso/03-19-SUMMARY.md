---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 19
subsystem: auth
tags: [callback, cookies-httponly, open-redirect, nextjs, playwright]

requires:
  - phase: 03-login-com-discord-e-controle-de-acesso
    provides: "03-09 (login, callback tracer, caminhoSeguro, callApi), 03-06 (POST /me/sessao)"
provides:
  - "lib/aviso.ts: AVISO_COOKIE, TIPOS_AVISO, avisoDoLogin, desfechoDoLogin"
  - "lib/conta-cookie.ts: CONTA_COOKIE, codificarConta, decodificarConta"
  - "lib/safe-next.ts: conviteParaEntrar (D-31)"
  - "callback com todos os desfechos"
affects: [03-10, 03-11, 03-12]

actuals:
  tokens: 14000
  tasks: 2
  commits: 4

key-files:
  created:
    - apps/web/lib/aviso.ts
    - apps/web/lib/aviso.test.ts
    - apps/web/lib/conta-cookie.ts
    - apps/web/lib/conta-cookie.test.ts
    - apps/web/lib/safe-next.test.ts
  modified:
    - apps/web/app/auth/callback/route.ts
    - apps/web/lib/safe-next.ts
    - apps/web/lib/api.test.ts
    - apps/web/lib/supabase/server.test.ts
    - apps/web/e2e/login.spec.ts
    - docs/bdd/login.feature.md

key-decisions:
  - "decodificarConta valida com perfilResumoSchema de @blog/shared (o web não depende de zod direto) mais a checagem de https e host cdn.discordapp.com"
  - "caminhoSeguro passou a rejeitar controle percent-encoded (%0d, %0a, %00, %7f); o caso /%0d%0aSet-Cookie do plano exige '/'"
  - "Resposta 200 com corpo inválido (motivo invalido) encerra a sessão e vai a erro=falha"

requirements-completed: [AUTH-01, AUTH-03, AUTH-04]

duration: ~40min
completed: 2026-12-11
status: complete
commits: 4
plan_head_before: 3df98542a82e0c07de5d3a692ef56230379a1bd6
plan_head_after: f6dbff56226003edebee8a07da1907d9436667ff
---

# Phase 03 Plan 19: Desfechos do callback do login Summary

**O callback grava `nl_aviso` (5 min) e `nl_conta` (30 dias) httpOnly, encerra a sessão local em 401/403/409/429, manda API lenta para `/entrar/conferindo`, e `conviteParaEntrar` fica pronto para as ações de escrita das Fases 4 e 7.**

## Accomplishments

- Tracer: `avisoDoLogin` (membro, papel-admin, papel-moderador, nao-membro, discord-fora), `codificarConta`/`decodificarConta` (adulterado, maior que 2 KB ou fora do schema vira `null`) e o callback gravando os dois cookies.
- Expansão: `desfechoDoLogin` puro, usado pelo callback (`signOut({ scope: 'local' })` antes do redirecionamento), `conviteParaEntrar` com teste de ida e volta, cenário `@unit` no `login.feature.md`.
- Web: 31 arquivos / 450 testes unitários, typecheck e lint verdes; Prettier limpo nos arquivos tocados.

## Task Commits

1. Task 1 RED: `5e58634` (test)
2. Task 1 GREEN (tracer): `1d4879e` (feat)
3. Task 2 RED: `65f9706` (test)
4. Task 2 GREEN: `f6dbff5` (feat)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `caminhoSeguro` aceitava `/%0d%0aSet-Cookie`**
- **Found during:** Task 2 (RED)
- **Fix:** rejeita sequências `%00-%1f` e `%7f`.
- **Files modified:** apps/web/lib/safe-next.ts
- **Commit:** f6dbff5

### Pendência de verificação (ambiente)

- **Nenhum E2E foi executado.** Depois do reinício da sessão o comando `docker` não existe mais neste WSL (integração do Docker Desktop desligada), então `bash scripts/e2e-local.sh e2e/login.spec.ts` não pôde rodar. Não contornei. Os E2E novos de `login.spec.ts` (aviso nao-membro, membro, discord-fora, conta sem e-mail, cancelado, `next=//evil.com`, cookies httpOnly/Lax) estão commitados mas **não foram vistos passando**; falta rodar o script com Docker ativo e conferir `E2E_LOCAL_OK`.
- Os RED de E2E também não foram observados falhando; o RED de unidade falhou como esperado.
- O E2E de cancelado pode já passar pelo tracer do 03-09 (guarda).
- Usuário `modo: 'fora'` assume que o Discord falso faz a conferência da API falhar e a API devolve `conferencia: 'nunca'`; confirmar na execução do E2E.

## Known Stubs

Nenhum. `/entrar/conferindo` é do 03-12 (ainda não existe; o redirecionamento do callback para lá não tem E2E até lá, como o plano prevê).

## Threat Flags

Nenhum. Mitigações: T-03-64 e T-03-75 (`safe-next.test.ts`, E2E `//evil.com`), T-03-65 (`desfechoDoLogin` + `signOut`), T-03-66 (schema + CDN + 2 KB), T-03-67 (zero `console.*` no callback).

## Acceptance Checks

`erro=limite`, `/entrar/conferindo` e `scope: 'local'` no callback = 1 cada; `console.` = 0; `conviteParaEntrar` exportado e testado; cenário "convidado a entrar" no BDD; commits `test(03-19)` antes de cada `feat(03-19)`.

## Self-Check: PASSED

Arquivos e os 4 commits conferidos no branch. Ressalva: E2E não rodado (acima).

## Verificação posterior do orquestrador (2026-12-11)

Com o Docker de volta, o orquestrador rodou `bash scripts/e2e-local.sh e2e/login.spec.ts` depois da junção do 03-18: 18 passaram (chromium e mobile), `E2E_LOCAL_OK`. Os cenários novos de aviso (não-membro, membro, Discord fora, conta sem e-mail), o cancelado, o `next=//evil.com` e os cookies httpOnly/Lax ficaram provados. A suíte completa (lint, typecheck, unit, http, integração) também passou.
