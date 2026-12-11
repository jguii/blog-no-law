---
phase: 03-login-com-discord-e-controle-de-acesso
plan: 06
subsystem: auth
tags: [nestjs, supabase-auth, discord, prisma, identidade, gate-de-membro, sec-01]

requires:
  - phase: 03-01
    provides: AuthGuard global, @CurrentAuth, AppModule.forRoot com keyResolver, env da fase
  - phase: 03-02
    provides: tabelas profiles, profile_handles, role_changes, trigger do último admin, contratos @blog/shared/auth e perfil
provides:
  - "POST /me/sessao: identidade do Discord pelo Supabase, cargo pelo bot, perfil criado ou atualizado num fluxo só"
  - "GET /me: estado lido do banco a cada requisição"
  - "aplicarConferencia: regras puras de D-01, D-03, D-04 e D-17, reaproveitáveis pela rotina do 03-08"
  - "DISCORD_CLIENT (DiscordRestClient) e SUPABASE_AUTH_CLIENT (SupabaseAuthHttpClient)"
  - "paraMeResponse (reaproveitado por 03-07 e 03-13) e código de erro conta_divergente"
affects: [03-07, 03-08, 03-09, 03-11, 03-13, 03-16, 03-18]

tech-stack:
  added: []
  patterns:
    - "Chamada de rede ao Discord fora da transação do Prisma; a transação só toca o banco"
    - "INSERT ... ON CONFLICT (auth_user_id) DO NOTHING RETURNING + SELECT FOR UPDATE para criar perfil sem corrida"
    - "Falha do Discord fecha o gate: nunca concede nem retira estado, só marca last_check_failed_at"
    - "Servidores node:http falsos em porta 0 que registram cabeçalhos (test/support/externos-falsos.ts)"

key-files:
  created:
    - apps/api/src/supabase/supabase-auth.client.ts
    - apps/api/src/discord/discord.client.ts
    - apps/api/src/identidade/conferencia.ts
    - apps/api/src/identidade/conferencia.spec.ts
    - apps/api/src/identidade/perfil-resposta.ts
    - apps/api/src/identidade/sessao.service.ts
    - apps/api/src/identidade/me.controller.ts
    - apps/api/test/support/externos-falsos.ts
    - apps/api/test/sessao.int-spec.ts
    - docs/bdd/gate-membro.feature.md
  modified:
    - apps/api/src/app.module.ts
    - packages/shared/src/auth.ts
    - packages/shared/src/auth.test.ts

key-decisions:
  - "O ID do Discord vem só de identities[provider=discord].id em /auth/v1/user (com apikey); o id do usuário precisa ser igual ao sub, senão 401"
  - "O serviço compara authUserId com auth.sub; o cliente do Supabase mantém a assinatura buscarIdentidade(token) do plano"
  - "O candidato a @ é resolvido na transação; um @ tomado por outro perfil derruba o outro para u<discord_id> e o @ antigo vai para profile_handles por upsert"
  - "conta_divergente (409) quando o INSERT estoura a unicidade de discord_id com outro auth_user_id; conflito de @ concorrente repete a transação uma vez"

patterns-established:
  - "aplicarConferencia devolve { campos, mudancaDeMembro, conferencia } e não toca em banco nem em relógio (agora injetado)"
  - "DiscordRestClient aceita opções de timeout e tentativas por um token DISCORD_REST_OPCOES opcional, para testar o prazo sem esperar 10 s"

requirements-completed: [AUTH-01, AUTH-03, SEC-01]

duration: ~35min
completed: 2026-12-11
status: complete

actuals:
  tokens: 32000
  tasks: 2
  commits: 4
plan_head_before: ddb7de2dda5c3f64fa15f10f47364aabfefb0c7d
commits: 4
plan_head_after: d6cc294a0702ed036475aee8d5e6f3eff524afe5

coverage:
  - id: D1
    description: "Membro do clã entra por POST /me/sessao, o perfil nasce com o discord_id da identidade (nunca o do user_metadata), membro true, linha membership no histórico; GET /me devolve o mesmo estado"
    requirement: AUTH-01
    verification:
      - kind: integration
        ref: "apps/api/test/sessao.int-spec.ts (tracer)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Gate de membro: sem o cargo vira comum; perda e recuperação do cargo mudam o estado; Discord em falha, 401, 403, 5xx ou lento mantém o último estado e usuário novo entra comum com conferencia nunca"
    requirement: AUTH-03
    verification:
      - kind: unit
        ref: "apps/api/src/identidade/conferencia.spec.ts (11 casos)"
        status: pass
      - kind: integration
        ref: "apps/api/test/sessao.int-spec.ts (D-01, D-03, D-04, lento)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Bootstrap de admin só com zero admins, sob advisory lock, e dois IDs em paralelo geram um admin; handle D-20; corrida de dois POST do mesmo usuário novo cria um perfil e um primeiroLogin"
    requirement: SEC-01
    verification:
      - kind: integration
        ref: "apps/api/test/sessao.int-spec.ts (D-09, D-20, concorrência)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Sem identidade do Discord 403, token recusado 401, Supabase fora 503, usuário diferente do sub 401, discord_id duplicado 409, sem perfil 404, sem banco 503, nenhuma resposta ou coluna com e-mail"
    requirement: SEC-01
    verification:
      - kind: integration
        ref: "apps/api/test/sessao.int-spec.ts (identidade, D-27, sem banco)"
        status: pass
    human_judgment: false
---

# Phase 03 Plan 06: Sessão e gate de membro na API Summary

**`POST /me/sessao` descobre o ID do Discord na identidade do Supabase (nunca no token), confere o cargo com o bot, cria ou atualiza o perfil e aplica o primeiro admin, o `@` e a regra de membro de forma que uma falha do Discord nunca dá nem tira permissão; `GET /me` lê o mesmo estado do banco.**

## Performance

- **Duração:** ~35 min
- **Tarefas:** 2 (Task 1 tracer, Task 2 regras), cada uma com RED antes de GREEN
- **Arquivos:** 13 em `files_modified`, dentro da exceção do D-32

## Accomplishments

- **Tracer (Task 1):** BDD `gate-membro.feature.md` com 11 cenários, servidores falsos do Supabase e do Discord, e o caso de um membro entrando pela primeira vez com `user_metadata.provider_id` adulterado (o perfil grava o ID da identidade). O Supabase falso recebeu `apikey` igual à chave publicável e o Discord falso recebeu `Authorization: Bot <token>`.
- **Regras (Task 2):** `aplicarConferencia` pura (D-01, D-03, D-04, D-17), bootstrap do primeiro admin sob `pg_advisory_xact_lock(hashtext('identidade:admins'))` com `actor_kind = 'bootstrap'`, troca de `@` com `profile_handles` (D-20), `conta_divergente` (409) e `conta_divergente` em `CODIGOS_ERRO`.
- **Verificação:** 21 casos de integração em `sessao.int-spec.ts` (3 execuções seguidas verdes), 11 de unidade da conferência, 77 do `@blog/shared`; `lint`, `typecheck`, `test`, `test:http` (54) e `test:integration` (todos) verdes.

## TDD

- **RED 1 (`f427630`):** o tracer falhou com 404 (rota inexistente), executando de fato o alvo. RED válido.
- **GREEN 1 (`ee7d7be`):** clientes, conferência mínima, serviço, controller e módulo.
- **RED 2 (`390a1c4`):** `conferencia.spec.ts` falhou em 2 casos por asserção (fora do servidor e falha sem perfil, que o tracer ainda não tratava), os casos de integração de bootstrap, `@` e concorrência falharam por asserção, e `auth.test.ts` falhou por `conta_divergente` ausente. Os demais casos já passavam com o comportamento fail-closed do tracer (falha mantém estado), o que é esperado.
- **GREEN 2 (`d6cc294`):** todas as regras; nenhum REFACTOR separado.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] O `@discordjs/rest` apaga o token depois de um 401**
- **Found during:** Task 2, na primeira rodada completa de integração
- **Issue:** depois de uma resposta 401 do Discord falso, toda chamada seguinte do mesmo cliente falhava com "Expected token to be set for this request" (`motivo: rede`), então um 401 passageiro deixaria o gate de membro fora do ar até reiniciar a API.
- **Fix:** `DiscordRestClient` guarda o token e chama `setToken` de novo depois de qualquer falha (`restaurarToken`).
- **Files modified:** `apps/api/src/discord/discord.client.ts`
- **Commit:** `d6cc294`

**2. [Rule 3 - Bloqueio] `pg_advisory_xact_lock` não passa por `$queryRaw`**
- **Issue:** o retorno `void` dá `UnsupportedNativeDataType` no adapter do Prisma.
- **Fix:** o lock usa `$executeRaw`.
- **Commit:** `d6cc294`

**3. [Escolha de implementação] Passo (b) do D-20 não é executado**
- O plano manda apagar a linha de `profile_handles` do `@` que passa a ser atual, mas o `app_api` não tem `DELETE` nessa tabela (grant do 03-02). Como a busca prefere sempre o `@` atual e usa `profile_handles` só como redirecionamento quando nenhum perfil atual o usa (RESEARCH, Pitfall 10), a linha antiga fica inerte. Se o 03-07 ou o 03-13 resolverem `@` por `profile_handles` antes de `profiles.handle`, devem inverter a ordem.

**4. [Extensão do plano] `DISCORD_REST_OPCOES`**
- Token opcional para o teste do prazo de 10 s usar 300 ms sem esperar. O `@discordjs/rest` repete em `AbortError`, então o prazo real de uma conferência pode chegar a 3 tentativas de 10 s; o 03-18 deve decidir se baixa isso.

**Total:** 2 correções automáticas, 2 ajustes de desenho. **Impacto:** nenhum no escopo.

## Known Stubs

Nenhum.

## Notas para os próximos planos

- **conta_divergente:** acontece quando o mesmo `discord_id` aparece com outro `auth_user_id` (por exemplo, usuário apagado e recriado no Auth). O `app_api` não pode trocar `auth_user_id`; a correção é manual, por um admin do banco com a conexão do dono, atualizando `profiles.auth_user_id` do perfil existente.
- **Falha do Discord no log:** `logger.warn` com o ID interno do perfil e o `motivo`; nunca o token.
- **Assunção A4** (`apikey` em `/auth/v1/user` contra o Supabase real) continua provada só com o falso; a prova é o UAT real do 03-16.
- O `GET /me` não confere o Discord; só o login (e a rotina do 03-08) atualizam o estado.

## Threat Flags

Nenhum novo. Mitigações do registro cobertas por teste: T-03-17 (ID só da identidade, `user_metadata` adulterado, grep em `apps/api/src` = 0), T-03-18 (um admin após bootstrap paralelo), T-03-19 (falha 500/403/401/lento mantém estado), T-03-20 (403 sem criar perfil), T-03-21 (prazos de 5 s e 10 s, logs sem token), T-03-SC (nenhum pacote novo).

## Self-Check: PASSED

- Arquivos: os 13 de `files_modified` existem (10 criados, 3 alterados) e `app.module.ts` registra `MeController`, `SessaoService` e os dois clientes.
- Commits: `f427630`, `ee7d7be`, `390a1c4`, `d6cc294` presentes no histórico, com `test(03-06)` antes de cada `feat(03-06)`.
- Critérios: `grep user_metadata apps/api/src` = 0; `apikey` >= 1; `identidade:admins` = 1; `email` = 0; 11 linhas `## Cenário:`.
