---
phase: 03-login-com-discord-e-controle-de-acesso
fixed_at: 2026-12-16T00:00:00Z
review_path: .planning/phases/03-login-com-discord-e-controle-de-acesso/03-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Fase 3: Relatório de correção da revisão (metade API)

**Corrigido em:** 2026-12-16
**Revisão de origem:** `.planning/phases/03-login-com-discord-e-controle-de-acesso/03-REVIEW.md`
**Iteração:** 1
**Branch / worktree:** `gsd-wt-03-fix-api` em `/home/jgui/Blog No Law/.claude/worktrees/gsd-wt-03-fix-api`

**Resumo:**
- Achados no escopo: 10 (WR-01 a WR-08, IN-02, IN-03)
- Corrigidos: 10
- Pulados: 0
- Fora do escopo, intocados: WR-09 a WR-12 e IN-06 a IN-09 (web, outro fixer), e IN-01, IN-04, IN-05 (não pedidos).
- Nenhuma migration nova foi necessária. Nenhum pacote foi adicionado.

Cada achado tem um commit `test(03)` que falhava antes e um commit `fix(03)` que o faz passar. O WR-08 acrescentou mais um teste ao commit do fix (ver abaixo).

## Corrigidos

### WR-01: `GET /membros/:handle` sem limite de taxa

**Arquivos:** `apps/api/src/identidade/membros.controller.ts`, `apps/api/test/membros-limite.http-spec.ts`
**Commits:** teste `52ed88d`, fix `f533519`
**Correção:** o `@SkipThrottle` saiu e entrou `@Throttle({ padrao: { limit: 300, ttl: 60_000 } })`. Sem sessão, o `SubThrottlerGuard` já usa o IP como chave, então o balde é por IP e mais generoso que o padrão (120). `/health/live` continua isento (teste confirma 305 chamadas seguidas com 200). `/health/ready` e `/status` não foram mexidos, pois são da fase 1 e o pedido citava só `/membros`.

### WR-02: espera sem teto no 429 do Discord

**Arquivos:** `apps/api/src/discord/discord.client.ts`, `apps/api/src/discord/discord.client.spec.ts`
**Commits:** teste `0cabc93`, fix `a7e198c`
**Correção:** o `REST` passou a ter `rejectOnRateLimit` rejeitando quando a espera passa de 2 s, e `motivoDoErro` devolve `'limite'` para `RateLimitError`. Esperas curtas ainda são absorvidas.
**Observação:** o primeiro teste do fix ainda falhava, porque no caminho do 429 inesperado o `@discordjs/rest` põe o tempo real em `retryAfter` e deixa `timeToReset` perto de zero. A condição usa `Math.max(timeToReset, retryAfter)`. Agora `buscarMembro` e `listarCargos` devolvem `falha/limite` e `buscarUsuario` devolve `'falha'` na hora, sem dormir.
**Não feito:** o teto global de tempo do login (`Promise.race`) que a revisão citou como "considerar". Com o 429 rejeitado, o pior caso volta a ser o de rede degradada (timeout x tentativas), que já existia.

### WR-03: falha do JWKS virava 401

**Arquivos:** `apps/api/src/auth/auth.guard.ts`, `apps/api/src/auth/jwt-verifier.ts`, `apps/api/test/auth-infra.http-spec.ts`
**Commits:** teste `63b1dee`, fix `a07770d`
**Correção:** novo `falhaDeInfraDoJwks`. É infraestrutura (503) tudo que não for `JOSEError`, mais os códigos `ERR_JWKS_TIMEOUT`, `ERR_JWKS_INVALID` e `ERR_JOSE_GENERIC` (o jose usa este último para "o JWKS não respondeu 200" e "o JWKS não é JSON"). Qualquer outro erro do jose continua 401. A matriz negativa existente (12 casos) continua verde.
**Ajuste necessário:** `verifySupabaseJwt` lançava `new Error('sub ausente')`, que agora cairia em 503. Passou a lançar `errors.JWTInvalid`, então token válido sem `sub` segue 401 (há teste).
**Atenção:** a sugestão da revisão (`JOSEError` exceto `JWKSTimeout` ⇒ 401) deixaria o "non-200" e o "JSON inválido" como 401, por isso a lista de códigos acima.

### WR-04: `discord_id` da identidade não era conferido com o do perfil

**Arquivo:** `apps/api/src/identidade/sessao.service.ts`; teste em `apps/api/test/identidade-corridas.int-spec.ts`
**Commits:** teste `c00d092`, fix `bb6c156`
**Correção:** dentro da transação, depois de ler o perfil, `perfil.discordId !== discordId` lança `ConflictException({ codigo: 'conta_divergente' })` (409) e desfaz tudo. O teste prova que nem cargo, nem nome, nem bootstrap são aplicados (usa um ID da lista de bootstrap como identidade intrusa).
**Status:** corrigido. Por ser uma condição de autorização, vale uma conferência humana rápida.

### WR-05: ator não era revalidado dentro da transação

**Arquivo:** `apps/api/src/identidade/papeis.service.ts`; testes em `apps/api/test/identidade-corridas.int-spec.ts`
**Commits:** teste `e17dc36`, fix `b284d55`
**Correção:** novo `exigirAtorAdmin`, chamado em `mudarPapel` e em `definirBloqueio` depois do advisory lock `identidade:admins`. Se o ator já não for admin: `ForbiddenException` (403) e nada é gravado. `definirBloqueio` passou a tomar o mesmo advisory lock, para a conferência valer até o commit. Os testes usam o serviço direto, com o ator rebaixado no banco depois de o guard ter passado.
**Status:** corrigido, requer verificação humana (lógica de autorização sob concorrência).

### WR-06: recusas de autenticação nunca passavam por limitador

**Arquivos:** `apps/api/src/auth/auth.guard.ts`, `apps/api/test/auth-limite.http-spec.ts`
**Commits:** teste `cf299a2`, fix `5a2c472`
**Correção:** decisão de projeto, conferir. Inverter a ordem dos guards faria todo o tráfego autenticado cair no balde por IP (a Vercel concentra os IPs), desfazendo o limite por `sub`. Em vez disso, o `AuthGuard` injeta o `ThrottlerStorage` e cada recusa (sem token, token inválido) conta num balde por IP (`auth-recusa:<ip>`, 60 por minuto, bloqueio de 1 min). Até 60 recusas a resposta é 401; depois, 429. Quem manda token válido não passa por esse balde e não é afetado (o teste confirma 200 do mesmo IP bloqueado). Falha de infraestrutura do JWKS (503) não conta.
**Limite escolhido:** 60 por minuto é uma escolha minha, ajustável (`RECUSAS_POR_MINUTO`).

### WR-07: Unknown User (10013) mantinha a pessoa como membro

**Arquivos:** `apps/api/src/discord/discord.client.ts`, `apps/api/src/discord/discord.client.spec.ts`
**Commits:** teste `1d0acda`, fix `6b5a383`
**Correção:** `FORA_DO_SERVIDOR = new Set([10007, 10013])`; `buscarMembro` devolve `{ tipo: 'fora' }` para os dois. `buscarUsuario` já devolvia `null` para 404.
**Pendente (a confirmar):** o comportamento real do Discord com 10013 em `GET /guilds/{id}/members/{id}` não foi verificado, e o `scripts/discord-bot-check.mjs` não foi estendido com um ID inexistente (exige o Discord real, não foi tentado).

### WR-08: ordem das travas invertida (deadlock)

**Arquivos:** `apps/api/src/identidade/papeis.service.ts`; testes em `apps/api/test/identidade-corridas.int-spec.ts`
**Commits:** teste `259662d`, fix `c283f2d`
**Correção:** ordem única "linha do perfil, depois advisory lock `identidade:admins`" (a do login com bootstrap e a do trigger). `mudarPapel` agora chama `travarAlvo` antes do advisory lock; `definirBloqueio` já nascia nessa ordem (WR-05). Sem migration.
**Teste:** o deadlock é reproduzido de forma determinística (um cliente externo segura o advisory lock, `mudarPapel` e o login do alvo de bootstrap enfileiram, o lock é solto). Antes do fix dá `40P01`.
**Achado extra durante a correção:** só inverter a ordem fez "dois admins se rebaixando juntos" dar deadlock de forma intermitente. O histórico (`role_changes`) referencia o ator por chave estrangeira, o que pede `FOR KEY SHARE` na linha do ator, e o `FOR UPDATE` do alvo bloqueava isso quando o ator era alvo da outra transação. `travarAlvo` passou a `FOR NO KEY UPDATE`, que ainda serializa as escritas mas não conflita com `KEY SHARE`. Um segundo teste determinístico cobre esse caso e foi incluído no commit do fix (`c283f2d`), não num commit de teste separado, porque contra o HEAD anterior ele já passava.
**Resíduo conhecido:** continua existindo um ciclo teórico bem mais raro, entre o login de uma pessoa de bootstrap que precisa trocar o `@` de outro perfil (`resolverHandle` atualiza a linha de outro perfil já segurando o advisory lock) e uma mudança de papel nesse outro perfil. Resolver exigiria mexer no trigger do banco ou no login, o que é desproporcional aqui. Não tratado.
**Status:** corrigido, requer verificação humana (ordem de travas).

### IN-02: `membros_404` do `verify-remote-api.sh` não chegava ao banco

**Arquivos:** `scripts/verify-remote-api.sh`, `scripts/verify-remote-api.test.mjs`
**Commits:** teste `bf3f12e`, fix `d783619`
**Correção:** o handle de teste passou de `nao-existe-verificacao` para `nao_existe_verificacao` (casa com `^[a-z0-9_.]{2,32}$`), então a rota consulta o banco. O servidor falso do teste foi atualizado junto.

### IN-03: checagem de segredo na imagem não cobria o token do bot

**Arquivos:** `scripts/smoke-container.sh`, `scripts/smoke-container.test.mjs`
**Commits:** teste `bf3f12e`, fix `d783619`
**Correção:** `DISCORD_BOT_TOKEN` entrou no regex de nomes proibidos no `Config.Env`. O teste extrai o regex do script e confere que cobre `DATABASE_URL`, `SENTRY_DSN`, `DEPLOY_HOOK_URL` e `DISCORD_BOT_TOKEN`, sem pegar `NODE_ENV`, `GIT_SHA` e `PORT`. `SUPABASE_SECRET_KEY` não foi incluído (a revisão dizia "se um dia existir").

## Verificação

Rodada no worktree isolado `gsd-wt-03-fix-api` (não no checkout principal), com banco de teste compartilhado sob `flock`. Os números abaixo são reproduzíveis rodando os mesmos comandos nesse worktree.

| Gate | Resultado |
|---|---|
| `pnpm run format:check` | ok |
| `pnpm run test:scripts` | 135 passam, 0 falham |
| `turbo run lint typecheck test test:http` (`@blog/api`, `@blog/shared`) | 9 tarefas ok; unit api 74, unit shared 96, http 8 arquivos |
| `turbo run test:integration` (`@blog/api`, `@blog/shared`), sob flock | 3 tarefas ok; 8 arquivos de integração, 6 testes de script do api |

O `sentry.http-spec.ts` só passa com `dist` construído; o turbo constrói antes (rodado por ele, verde). Rodando o vitest solto, sem `dist`, ele falha por esse motivo e não por causa destas mudanças.

## Pontos para o orquestrador

- Nada foi commitado além dos commits por achado; este relatório não foi commitado.
- Para integrar: `gsd-wt-03-fix-api` tem 18 commits sobre o ponto de partida (`c33faec`). Os arquivos tocados são só de `apps/api` e `scripts`, sem sobreposição com o web.
- WR-04, WR-05 e WR-08 são lógica de autorização e concorrência; recomendo uma leitura humana, mesmo com os testes determinísticos.

---

_Corrigido: 2026-12-16_
_Corretor: Claude (gsd-code-fixer)_
_Iteração: 1_
