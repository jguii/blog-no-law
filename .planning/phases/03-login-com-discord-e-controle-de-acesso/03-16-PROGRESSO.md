# Plano 03-16: nota de progresso (parcial, o plano NÃO terminou)

Esta nota não é o SUMMARY. O plano 03-16 só fecha depois do push, do PR, do CI verde, do merge, da
migration em produção e do UAT do autor. Aqui está só a parte local da Task 1.

## O que foi feito (parte local da Task 1, passos 1 a 3 e o portão local do passo 4)

| Passo | Commit | O que entrou |
| ----- | ------ | ------------ |
| RED   | `aa1132a` `test(03-16): add failing remote checks for login and the roles panel` | Casos novos em `scripts/verify-remote-api.test.mjs` e `scripts/verify-remote-web.test.mjs`. 10 dos 32 testes falhavam por asserção (não por erro de sintaxe) |
| GREEN | `80de09a` `feat(03-16): verify login and access control on the published apps` | `scripts/verify-remote-api.sh` e `scripts/verify-remote-web.sh` com os itens novos. 32 de 32 testes passam |

Itens novos:

- API: `auth_me` e `auth_admin` (`/me` e `/admin/pessoas` sem token respondem 401) e `membros_404`
  (`/membros/nao-existe-verificacao` responde 404 com `nao_encontrado` no corpo guardado em arquivo).
- Web: `csp_avatar` (`img-src` com `https://cdn.discordapp.com`, diretiva certa), `noindex:/entrar`
  (entrou no laço de `/kit` e `/status`), `admin_404`, `api_sessao` (`"estado":"deslogado"` e
  `Cache-Control` com `no-store`) e `entrar_iniciar` (redirecionamento sem seguir, `Location` com
  `{origem}/auth/v1/authorize` e `provider=discord`; origem de `VERIFY_AUTH_ORIGIN` ou
  `https://*.supabase.co`).
- Nunca imprime corpo, `Location` nem o cookie do PKCE (há teste para isso). Sem `set -x`.

Critérios de aceite medidos: `auth_me|auth_admin|membros_404` em `verify-remote-api.sh` = 8 (mínimo 3);
`csp_avatar|admin_404|api_sessao|entrar_iniciar` em `verify-remote-web.sh` = 15 (mínimo 4); `set -x` = 0 nos
dois; o commit `test(03-16)` vem antes do `feat(03-16)`.

## Resultados

- `node --test scripts/verify-remote-api.test.mjs scripts/verify-remote-web.test.mjs`: 32 de 32.
- Execução real do `<verify>` (build do web e `next start` em `127.0.0.1:3120`, com
  `VERIFY_AUTH_ORIGIN=http://127.0.0.1:54321`): `REMOTE_WEB_OK http://127.0.0.1:3120`.
- Portão local, com o comando do orquestrador no lugar de `pnpm run verify`:
  - `docker compose -f compose.test.yaml up -d --wait`: saudável.
  - `FORMAT_TRACKED_OK`, `check:raw-html`, `test:scripts` (134 de 134), `build` e
    `turbo run lint typecheck test test:http test:integration`: saída 0. A primeira passada veio toda do cache
    do Turbo, então a repeti com `--force` (0 em cache, 15 de 15 tarefas): web 729 testes unitários (51
    arquivos) e 5 de integração; shared 96; api 70 unitários, 54 `test:http` e 113 de integração.
- E2E completo (`flock … bash scripts/e2e-local.sh`): `E2E_LOCAL_OK`, 196 passaram (115 em `chromium`, 81 em
  `mobile`), 72 ignorados por desenho dos projetos (19 em `chromium`, 53 em `mobile`), 0 falhas, 0 instáveis,
  nenhum `erro=limite`, em 10,6 min. As linhas `[WebServer] @supabase/ssr: could not base64url-decode…` do log
  vêm do caso do cookie de sessão adulterado e não são falha.

## Desvio

- **[Regra 1 - Bug no plano]** O `<verify>` do plano exporta `NEXT_PUBLIC_SUPABASE_URL` e
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, mas o servidor do Next lê `SUPABASE_URL` e
  `SUPABASE_PUBLISHABLE_KEY` (`apps/web/lib/supabase/server.ts`, `authConfig()`). Com os nomes do plano o
  `authConfig()` volta `null`, `/entrar/iniciar` manda para `/entrar?erro=falha` e a checagem `entrar_iniciar`
  falha (bom sinal: a checagem pega a configuração quebrada). A execução real passou com `SUPABASE_URL=http://127.0.0.1:54321`,
  `SUPABASE_PUBLISHABLE_KEY=sb_publishable_TESTKEY_abc123XYZ` e `SITE_URL=http://127.0.0.1:3120`. Nenhum
  arquivo de produção mudou por isso; vale corrigir o texto do plano ou do runbook se ele for reaproveitado.

## O que falta (nada disso foi feito)

1. `git push origin HEAD:refs/heads/gsd/phase-03-login-com-discord-e-controle-de-acesso` (o pre-push roda;
   nunca `--no-verify`, nunca force push).
2. Abrir o PR para a `main` se ainda não houver (corpo em pt-BR) e esperar
   `gh pr checks gsd/phase-03-login-com-discord-e-controle-de-acesso --watch --required` com o `ci-ok` e o job
   `e2e` verdes.
3. Task 2: merge (`--merge`), `migrate` do `deploy-api.yml` aplicando `20261205120000_identidade`,
   `wait-for-commit.sh`, `verify-db-security.mjs` (dono e `--as-app`), `discord-bot-check.mjs`,
   `verify-supabase-auth.mjs`, `verify-remote-api.sh` e `verify-remote-web.sh` contra produção. O item
   `entrar_iniciar` em produção usa a regra `https://*.supabase.co` (sem `VERIFY_AUTH_ORIGIN`).
4. Task 3: UAT do autor com o Discord real (8 passos) e a conferência por `GET /membros/{UAT_HANDLE}`.
5. Escrever `03-16-SUMMARY.md` (com `commits:`, `plan_head_before`, `plan_head_after` medidos), atualizar
   ROADMAP e STATE e registrar o adiamento do E2E de escrita real para as Fases 4 e 7 (D-31).
