---
phase: 03-login-com-discord-e-controle-de-acesso
reviewed: 2026-12-16T00:00:00Z
depth: standard
files_reviewed: 98
files_reviewed_list:
  - .github/workflows/ci.yml
  - apps/api/package.json
  - apps/api/prisma/migrations/20261205120000_identidade/migration.sql
  - apps/api/prisma/schema.prisma
  - apps/api/scripts/verify-db-security.mjs
  - apps/api/src/app.module.ts
  - apps/api/src/auth/auth.guard.ts
  - apps/api/src/auth/decorators.ts
  - apps/api/src/auth/jwt-verifier.ts
  - apps/api/src/auth/papeis.decorator.ts
  - apps/api/src/auth/roles.guard.ts
  - apps/api/src/auth/sub-throttler.guard.ts
  - apps/api/src/config/env.ts
  - apps/api/src/debug/debug.controller.ts
  - apps/api/src/discord/discord-sync.scheduler.ts
  - apps/api/src/discord/discord-sync.service.ts
  - apps/api/src/discord/discord.client.ts
  - apps/api/src/health/health.controller.ts
  - apps/api/src/identidade/admin-discord.controller.ts
  - apps/api/src/identidade/admin-pessoas.controller.ts
  - apps/api/src/identidade/conferencia.ts
  - apps/api/src/identidade/me.controller.ts
  - apps/api/src/identidade/membros.controller.ts
  - apps/api/src/identidade/membros.service.ts
  - apps/api/src/identidade/papeis.service.ts
  - apps/api/src/identidade/perfil-resposta.ts
  - apps/api/src/identidade/persistir-conferencia.ts
  - apps/api/src/identidade/sessao.service.ts
  - apps/api/src/status/status.controller.ts
  - apps/api/src/supabase/supabase-auth.client.ts
  - packages/shared/src/auth.ts
  - packages/shared/src/insignias.ts
  - packages/shared/src/membros.ts
  - packages/shared/src/papeis.ts
  - packages/shared/src/perfil.ts
  - packages/shared/src/status.ts
  - packages/shared/src/zod.ts
  - scripts/discord-bot-check.mjs
  - scripts/e2e-local.sh
  - scripts/smoke-container.sh
  - scripts/verify-remote-api.sh
  - scripts/verify-remote-web.sh
  - scripts/verify-supabase-auth.mjs
  - apps/web/app/admin/papeis/acesso.ts
  - apps/web/app/admin/papeis/actions.ts
  - apps/web/app/admin/papeis/historico/loading.tsx
  - apps/web/app/admin/papeis/historico/page.tsx
  - apps/web/app/admin/papeis/insignias/loading.tsx
  - apps/web/app/admin/papeis/insignias/page.tsx
  - apps/web/app/admin/papeis/layout.tsx
  - apps/web/app/admin/papeis/loading.tsx
  - apps/web/app/admin/papeis/page.tsx
  - apps/web/app/api/sair/route.ts
  - apps/web/app/api/sessao/conferir/route.ts
  - apps/web/app/api/sessao/route.ts
  - apps/web/app/auth/callback/route.ts
  - apps/web/app/entrar/conferindo/page.tsx
  - apps/web/app/entrar/iniciar/route.ts
  - apps/web/app/entrar/page.tsx
  - apps/web/app/layout.tsx
  - apps/web/app/membros/[handle]/carregar.ts
  - apps/web/app/membros/[handle]/layout.tsx
  - apps/web/app/membros/[handle]/loading.tsx
  - apps/web/app/membros/[handle]/page.tsx
  - apps/web/components/admin/dialogo-gerenciar.tsx
  - apps/web/components/admin/erro-painel.tsx
  - apps/web/components/admin/form-insignias.tsx
  - apps/web/components/admin/lista-pessoas.tsx
  - apps/web/components/admin/nav-painel.tsx
  - apps/web/components/admin/ressincronizar.tsx
  - apps/web/components/conta/avatar.tsx
  - apps/web/components/conta/aviso-sessao.tsx
  - apps/web/components/conta/botao-entrar.tsx
  - apps/web/components/conta/conferindo.tsx
  - apps/web/components/conta/insignia.tsx
  - apps/web/components/conta/menu-conta.tsx
  - apps/web/components/conta/nota-dono.tsx
  - apps/web/components/icons.tsx
  - apps/web/components/menu-teclado.ts
  - apps/web/components/mobile-menu.tsx
  - apps/web/components/site-header.tsx
  - apps/web/components/ui/button.tsx
  - apps/web/components/ui/campos.tsx
  - apps/web/lib/admin.ts
  - apps/web/lib/api.ts
  - apps/web/lib/aviso.ts
  - apps/web/lib/conta-cookie.ts
  - apps/web/lib/conteudo.ts
  - apps/web/lib/contrast.ts
  - apps/web/lib/historico.ts
  - apps/web/lib/safe-next.ts
  - apps/web/lib/security-headers.ts
  - apps/web/lib/sessao.ts
  - apps/web/lib/supabase/server.ts
  - apps/web/package.json
  - apps/web/playwright.config.ts
  - apps/web/proxy.ts
  - apps/web/vitest.config.ts
findings:
  critical: 0
  warning: 12
  info: 9
  total: 21
status: issues_found
---

# Revisão de código da Fase 3

Dois revisores em paralelo, profundidade standard, base a3bb1f6 (main). Achados da API: WR-01 a WR-08 e IN-01 a IN-05. Achados do web (renumerados): WR-09 a WR-12 e IN-06 a IN-09.

# Parte 1: API, contratos e scripts


# Phase 3: Relatório de revisão de código (API, contratos compartilhados e scripts)

**Reviewed:** 2026-12-16
**Depth:** standard
**Files Reviewed:** 43
**Status:** issues_found

## Summary

Foram revisados os 43 arquivos do recorte API, `packages/shared` e scripts da fase 3. O núcleo de autorização está sólido, e a lista abaixo foi conferida no código:

- O `AuthGuard` fixa ES256, `iss` e `aud`, e lê só `sub` e `session_id` do token.
- O `RolesGuard` lê o papel do banco a cada requisição. Nenhum caminho confia em `role` do token.
- Ambos os controllers de admin têm `@Papeis('admin')` no nível da classe.
- A identidade do Discord vem do `/auth/v1/user` do Supabase, e não de claims do token.
- O trigger do último admin e o `pg_advisory_xact_lock` compartilhado com o serviço fecham a corrida de dois admins se rebaixando ao mesmo tempo.
- O `role_changes` é só de inserção, também para o dono, e os grants do `app_api` são mínimos por coluna.
- Nenhum log ou script imprime token, chave ou URL de banco.

Não encontrei defeito provado de nível BLOCKER. Os problemas reais são de robustez e de defesa em profundidade:

- Uma rota pública sem limite de taxa que consulta o banco.
- Uma espera sem teto no cliente REST do Discord que pode travar o login.
- Falhas de infraestrutura do JWKS confundidas com token inválido.
- Falta de revalidação do ator dentro da transação de mudança de papel.
- Alguns pontos menores nos scripts de verificação.

## Warnings

### WR-01: `GET /membros/:handle` é público, consulta o banco e está isento de limite de taxa

**File:** `apps/api/src/identidade/membros.controller.ts:7-11`
**Issue:** O comentário justifica o `@SkipThrottle({ padrao: true })` com "todas as chamadas vêm do servidor da Vercel". Isso não vale: a API é um serviço público em `*.onrender.com` e qualquer cliente a alcança direto, sem passar pelo BFF. A rota é `@Public()` e faz de 1 a 3 consultas ao Postgres por chamada (`profile`, `profileHandle` e `discordRole`). Ela não tem limite de taxa, e como o `AuthGuard` não a exige, não há autenticação. Qualquer pessoa pode saturar o pool pequeno do `pg` e o plano gratuito do Supabase, derrubando login e painel. O mesmo vale para `/health/ready` e `/status`, que consultam o banco e também estão isentos. Esses dois são da fase 1, mas a mesma lógica se aplica.
**Fix:** Remover o `@SkipThrottle` de `MembrosController` e deixar o `SubThrottlerGuard` limitar por IP. Para não punir todo mundo pelo IP da Vercel, implementar o que o CLAUDE.md prevê: o Next repassa o IP real num header que a API só aceita junto com um segredo compartilhado. Como alternativa mínima, manter um balde mais alto só para o caso anônimo:
```ts
@Public()
@Throttle({ padrao: { limit: 300, ttl: 60_000 } })
@Controller('membros')
```

### WR-02: `@discordjs/rest` dorme sem limite em 429, então o login e a rotina podem ficar pendurados, e o motivo `'limite'` nunca é produzido

**File:** `apps/api/src/discord/discord.client.ts:93-98` (e `:63-74`)
**Issue:** O cliente REST é criado com `rejectOnRateLimit` no padrão (`null`). Em `node_modules/.../@discordjs/rest/dist/index.js:864-887`, um 429 faz `await sleep(retryAfter)` e repete a requisição, sem teto e sem contar em `retries`. O `timeout` de 10 s vale só para cada requisição de rede, não para essa espera. Dois efeitos:

1. Um 429 com `Retry-After` alto fica pendurado até o Discord liberar. O caso conhecido é o ban do Cloudflare em IPs compartilhados de PaaS, que dura bastante. O `POST /me/sessao` (`SessaoService.conferirSessao`) e o `ressincronizar` do admin ficam pendurados até o Discord liberar, em vez de cair no ramo D-04 ("falha mantém o estado").
2. O ramo `status === 429 → 'limite'` de `motivoDoErro` é código morto, porque o 429 nunca chega a `handleErrors`.

Além disso, no pior caso de rede degradada (timeout de 10 s × 3 tentativas, mais a segunda chamada `buscarUsuario`), o login leva cerca de 60 s.
**Fix:** Rejeitar o rate limit e mapear o erro:
```ts
new REST({ version: '10', api: env.DISCORD_API_BASE, timeout: 5_000, retries: 1,
  rejectOnRateLimit: () => true })
// motivoDoErro:
if (error instanceof RateLimitError) return 'limite';
```
Considerar um teto para o tempo total do login, por exemplo `Promise.race` com `AbortSignal.timeout`.

### WR-03: Qualquer falha na verificação do JWT vira 401, inclusive falha de infraestrutura do JWKS

**File:** `apps/api/src/auth/auth.guard.ts:45-54`
**Issue:** O `catch {}` converte todo erro de `jwtVerify` em `UnauthorizedException`. Isso inclui `JWKSTimeout` e erros de `fetch` ao buscar `/auth/v1/.well-known/jwks.json`, ou seja, uma indisponibilidade do Supabase com cache frio, como num cold start da Render. O cliente não distingue "token inválido" de "não consegui buscar a chave". Um BFF que trata 401 como sessão inválida pode apagar o cookie e deslogar todos por causa de uma oscilação passageira. O `SupabaseAuthHttpClient` já faz essa distinção (`invalido` e `falha`, com 503), mas o guard não.
**Fix:** Responder 401 só para erros de validação do `jose` e 503 para o resto:
```ts
import { errors } from 'jose';
} catch (error) {
  if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout)) {
    throw new UnauthorizedException();
  }
  throw new ServiceUnavailableException();
}
```
Isso exige confirmar quais classes do `jose` cobrem a falha de rede. `JWKSTimeout` é uma `JOSEError`, e uma falha de `fetch` sobe como `TypeError`.

### WR-04: O perfil não confere se o `discord_id` da identidade bate com o do perfil existente

**File:** `apps/api/src/identidade/sessao.service.ts:47-90`
**Issue:** O `discord_id` do perfil é imutável (o grant exclui a coluna). Mas `conferirSessao` acha o perfil só por `auth_user_id` (`FOR UPDATE` / `findUniqueOrThrow` em `:82-83`) e usa o `discordId` vindo agora do Supabase (`identities.find(provider === 'discord')`) para:

1. Conferir o cargo no Discord (`conferirNoDiscord`).
2. Decidir o bootstrap de admin (`:109`).

Se o usuário do Supabase passar a ter outra identidade Discord (identidade vinculada, ordem de `identities` diferente), a permissão do perfil A é calculada com o cargo da conta Discord B. Os nomes e o `@` também são gravados a partir de B. A restrição única só pega o caso em que B já tem perfil. É improvável com o Supabase configurado só com Discord, mas é uma lacuna de invariante num fluxo de autorização.
**Fix:** Depois de carregar o perfil, abortar se `perfil.discordId !== discordId`:
```ts
const perfil = await tx.profile.findUniqueOrThrow({ where: { authUserId: sub } });
if (perfil.discordId !== discordId) {
  throw new ConflictException({ codigo: 'conta_divergente' });
}
```

### WR-05: O ator não é revalidado dentro da transação (verificação e ação em momentos diferentes)

**File:** `apps/api/src/identidade/papeis.service.ts:133-152` e `:160-185` (chamadas em `admin-pessoas.controller.ts:62-64,77-78`)
**Issue:** O `RolesGuard` lê o papel do ator, e só depois o serviço abre a transação e age. Nada confere de novo, já sob o lock, se o `atorId` ainda é admin. Exemplo com dois admins A e B: A rebaixa B, e uma requisição de B (por exemplo, promover um terceiro a admin ou rebaixar A) já passou pelo guard antes do commit. Ela então executa depois de B ter sido rebaixado, e o histórico a registra como feita por B. O `ultimo_admin` impede o estado de zero admins, mas não impede uma ação de um ex-admin logo depois do rebaixamento. O SEC-01 promete que "um rebaixamento vale na requisição seguinte", e aqui há uma janela.
**Fix:** Em `mudarPapel`, depois do `pg_advisory_xact_lock`, e em `definirBloqueio`, depois de travar o alvo, conferir o papel do ator dentro da transação:
```ts
const ator = await tx.profile.findUnique({ where: { id: atorId }, select: { role: true } });
if (ator?.role !== 'admin') throw new ForbiddenException();
```
Em `definirBloqueio`, tomar o mesmo advisory lock antes, para a conferência ter a mesma garantia.

### WR-06: Requisições sem token válido nunca passam pelo limitador de taxa

**File:** `apps/api/src/app.module.ts:130-136` (ordem dos `APP_GUARD`) e `apps/api/src/auth/auth.guard.ts:41-43`
**Issue:** O `AuthGuard` roda antes do `SubThrottlerGuard` e lança 401 sem token ou com token inválido. O throttler só é avaliado depois. O tráfego não autenticado em rotas protegidas (inundação de `/me`, `/admin/*`, `/me/sessao` com lixo) é recusado sem contar em balde algum. O limite de 120 por minuto só protege quem já tem JWT válido. O custo de cada 401 é pequeno (verificação local do JWT), mas um `kid` desconhecido força a busca do JWKS, com cooldown de 30 s, e o `ip:` do tracker anônimo nunca é usado nesse caso.
**Fix:** Colocar o `SubThrottlerGuard` antes do `AuthGuard`, com tracker por IP quando `request.auth` ainda não existe, e manter o balde por `sub` depois da autenticação. Uma alternativa é um segundo throttler nomeado por IP, aplicado antes do `AuthGuard`.

### WR-07: Conta do Discord apagada pode ficar eternamente como "falha" e manter o estado de membro (a confirmar)

**File:** `apps/api/src/discord/discord.client.ts:116` e `:63-74`
**Issue:** Só o código `10007` (Unknown Member) vira `{ tipo: 'fora' }`. Qualquer outro 404 (por exemplo `10013 Unknown User`, que a API do Discord pode devolver para um ID de conta excluída) cai em `motivoDoErro → 'servidor'`. Para um membro que excluiu a conta do Discord, cada conferência (login e rotina) vira "falha", o D-04 mantém o último estado e `clan_member` permanece `true` para sempre. Isso contradiz o D-02 e o D-03 (quem sai perde a permissão em ~24 h) e polui o painel com "última conferência falhou". A suposição sobre o código 10013 não foi confirmada contra o Discord real. O `scripts/discord-bot-check.mjs` só testa o caso de não-membro com conta existente.
**Fix:** Tratar também `10013` como `fora`, depois de confirmar o comportamento real com um ID inexistente no `discord-bot-check`:
```ts
const FORA = new Set([10007, 10013]);
if (error instanceof DiscordAPIError && FORA.has(Number(error.code))) return { tipo: 'fora' };
```
`buscarUsuario` já devolve `null` para 404, e a rotina segue com `usuario: null`.

### WR-08: Ordem de travas invertida entre login com bootstrap e `mudarPapel` (deadlock possível, raro)

**File:** `apps/api/src/identidade/sessao.service.ts:82,112` versus `apps/api/src/identidade/papeis.service.ts:136-137`
**Issue:** O login toma primeiro a trava da linha do próprio perfil (`FOR UPDATE`, `:82`) e depois o advisory lock `identidade:admins` (`:112`, só para IDs da lista de bootstrap que não são admin). O `mudarPapel` toma o advisory lock primeiro e depois a trava do alvo (`travarAlvo`). Se um admin promove, rebaixa ou desfaz alguém que também está em `BOOTSTRAP_ADMIN_DISCORD_IDS` enquanto essa pessoa faz login, as duas transações esperam uma pela outra. O Postgres detecta o deadlock em cerca de 1 s e aborta uma delas com `40P01`, que vira 500 para o admin ou para o login. A janela é pequena, mas o ID de bootstrap continua na variável depois do bootstrap.
**Fix:** Padronizar a ordem. Em `bootstrap()`, tomar o advisory lock antes do `FOR UPDATE` do perfil, ou em `mudarPapel` travar a linha do alvo antes do advisory lock. Lembrar que o trigger do banco também toma o advisory lock depois da linha, então a ordem "linha, depois advisory" é a que já vale no caminho do trigger.

## Info

### IN-01: Detecção de violação de unicidade por texto do erro serializado

**File:** `apps/api/src/identidade/sessao.service.ts:56-61,136-140`
**Issue:** `violacaoUnica` serializa o erro inteiro com `JSON.stringify` e procura `discord_id` por `includes`. O nome do `@` é livre dentro de `[a-z0-9_.]` e pode ser literalmente `discord_id`. Uma colisão de `@` com esse valor, ou uma mensagem de erro que cite o texto da consulta (a INSERT lista `discord_id`), seria classificada como `conta_divergente` em vez de repetir a gravação. É um caso extremamente raro, mas o critério é frágil.
**Fix:** Comparar o nome da restrição (`profiles_discord_id_key`) em vez da substring solta, ou ler `error.meta.target`/`code` do erro do Prisma.

### IN-02: `membros_404` do `verify-remote-api.sh` não exercita o caminho do banco

**File:** `scripts/verify-remote-api.sh:104`
**Issue:** O handle de teste `nao-existe-verificacao` contém `-`, que não casa com `^[a-z0-9_.]{2,32}$`. O `MembrosService.buscar` devolve 404 antes de qualquer consulta ao banco (`membros.service.ts:28`). A verificação passa mesmo com o Prisma ou o banco quebrado nessa rota, então não prova o D-19 para um perfil inexistente.
**Fix:** Usar um handle válido e improvável, por exemplo `nao_existe_verificacao`.

### IN-03: A checagem de segredo na imagem não cobre o novo token do bot

**File:** `scripts/smoke-container.sh:168`
**Issue:** O regex de nomes proibidos no `Config.Env` da imagem é `^(DATABASE_URL|SENTRY_DSN|.*HOOK.*)$`. A fase 3 introduziu `DISCORD_BOT_TOKEN`, que é segredo e não está na lista. Um `ENV DISCORD_BOT_TOKEN=...` ou `ARG` promovido a `ENV` no Dockerfile passaria despercebido numa imagem pública no GHCR.
**Fix:** Incluir `DISCORD_BOT_TOKEN` (e, por simetria, `SUPABASE_SECRET_KEY` se um dia existir): `^(DATABASE_URL|SENTRY_DSN|DISCORD_BOT_TOKEN|.*HOOK.*)$`.

### IN-04: `verify-supabase-auth.mjs` só confere e-mail e anônimo desligados

**File:** `scripts/verify-supabase-auth.mjs:39-47`
**Issue:** O `AuthGuard` aceita qualquer JWT válido do Supabase, não só os de login com Discord. A garantia de que só entra gente com identidade Discord depende de nenhum outro provedor estar ligado (por exemplo `phone` ou outro OAuth). O script exige apenas `discord`, `email` e `anonymous_users`. A proteção hoje existe no `/me/sessao` (`sem_identidade_discord`) e no `@Papeis`, que exige perfil. Uma rota nova sem `@Papeis` ficaria aberta a quem tiver qualquer JWT.
**Fix:** Falhar se algum `external.*` diferente de `discord` for `true`:
```js
const outros = Object.entries(external).filter(([k, v]) => k !== 'discord' && v === true);
if (outros.length === 0) pass('so-discord'); else fail(`outros-provedores=${outros.map(([k]) => k).join(',')}`);
```
No futuro, o `AuthGuard` poderia exigir `app_metadata.provider === 'discord'`, tomando o cuidado de não usar esse claim para papéis.

### IN-05: Histórico de papéis não é garantido pelo banco, e a checagem de segurança não cobre grants por coluna nem funções

**File:** `apps/api/prisma/migrations/20261205120000_identidade/migration.sql` (trigger de `profiles`) e `apps/api/scripts/verify-db-security.mjs:136-147`
**Issue:** O comentário do cabeçalho diz que o histórico é garantido pelo banco, mas nada impede que o `app_api` mude `profiles.role` (o grant de UPDATE inclui a coluna) sem gravar a linha em `role_changes`. Só o código do serviço faz isso. O `bootstrap`, o `mudarPapel` e a rotina o fazem hoje, mas um caminho novo pode esquecer. Além disso, o `anon_authenticated_service_role_sem_privilegio` usa `has_table_privilege`, que só vê grants de tabela inteira. Um `GRANT SELECT (col)` para `anon` por coluna passaria no teste. O script também não verifica EXECUTE de funções, nem a existência dos triggers do último admin e do histórico, que são a defesa central do D-10 e do D-11.
**Fix:** Para o histórico, considerar um trigger `AFTER UPDATE OF role` que insere o `role_changes` (e remover a gravação manual). Para o script, acrescentar checagens com `has_column_privilege` por coluna, `has_function_privilege` para `anon`, `authenticated` e `service_role`, e a existência de `profiles_guarda_ultimo_admin` e `role_changes_somente_insercao_*` em `pg_trigger`.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_


# Parte 2: web (BFF Next.js)


# Phase 3: Revisão de código (metade web / BFF Next.js)

**Reviewed:** 2026-12-16
**Depth:** standard
**Files Reviewed:** 55
**Status:** issues_found

## Summary

Foram revisados os 55 arquivos do BFF: callback com PKCE, cookies `httpOnly`, `nl_aviso`/`nl_conta`, `caminhoSeguro`, `/api/sessao`, `/api/sair`, `/api/sessao/conferir`, `proxy.ts`, o painel de papéis com Server Actions, o perfil público e a CSP. A referência de necessidade (`necessity-review.md`) foi lida e nenhum achado de necessidade foi produzido (`necessity: 0`).

A base de segurança está sólida e eu tentei quebrá-la sem sucesso nestes pontos:

- **Redirecionamento aberto:** todo destino passa por `caminhoSeguro` (testei `//`, `\`, tab/CR/LF, `%0d`, `/.//evil.com`, esquemas). Nenhum escapa do host. Os `NextResponse.redirect` usam `SITE_URL` como base.
- **CSRF:** `/api/sair` e `/api/sessao/conferir` exigem `Origin === SITE_URL.origin`. As Server Actions repetem a checagem além da nativa do Next. O cookie é `SameSite=Lax`.
- **Cookies:** `httpOnly` sempre, `secure` pelo esquema do `SITE_URL`, `path=/`. O `provider_token` sai do cookie via `setSession`.
- **Confiança na sessão:** toda decisão usa `getClaims()` (assinatura verificada). O `getSession()` só lê o token para repassar à API, que valida de novo.
- **Permissão falsa com a API fora do ar:** `decidirAcesso` e `resolverSessao` caem em `indisponivel` / `confirmada: false`, nunca em "admin" ou "membro". Papel só vem de um `GET /me` confirmado, e o `ehDono` exige `confirmada`.
- **XSS:** não há `dangerouslySetInnerHTML`, `innerHTML` nem `eval` no escopo. Nome do Discord, nome de cargo e handle saem como texto React. A cor da insígnia entra como atributo `fill` numérico e validado. O link de convite é validado no servidor e de novo no cliente.
- **CSP:** a fase só acrescentou `https://cdn.discordapp.com` em `img-src`. O `'unsafe-inline'` em `script-src` já estava documentado como dívida da Fase 4 e não é regressão desta fase.

Não há problemas críticos. Os achados abaixo são quatro warnings (um deles quebra um cenário que a própria API suporta) e quatro itens de menor peso.

## Warnings

### WR-09: `permanentRedirect` (308) do perfil movido fica preso no cache do navegador e gera laço quando a pessoa volta ao `@` antigo

**File:** `apps/web/app/membros/[handle]/page.tsx:35`
**Issue:** `/membros/@A` responde `movido -> B` com `permanentRedirect` (308). Navegadores guardam o 308 sem prazo. A API suporta explicitamente a volta ao handle antigo: `membros.service.ts:54-55` diz "o `profiles.handle` vence a busca, pois a tabela de antigos nunca é apagada". Cenário: A troca `@a` por `@b` e depois volta para `@a`.

1. `/membros/@a` volta a ser o perfil vivo na API.
2. Quem visitou `/membros/@a` enquanto ele era "movido" tem o 308 `@a -> @b` em cache e nunca chega ao servidor.
3. `/membros/@b` (agora "movido") redireciona de novo para `@a`, e o navegador volta a `@b` pelo cache.

O resultado é `ERR_TOO_MANY_REDIRECTS` para esses visitantes, num link que o D-20 trata como contrato público (compartilhado no Discord e no WhatsApp). O mesmo problema acontece se o `@` antigo for reaproveitado por outra pessoa, porque os visitantes com o 308 em cache são mandados ao dono errado.
**Fix:** use redirecionamento temporário (307), ou 308 com `Cache-Control` curto, que o `redirect()` do Next não permite configurar. A opção mais simples é trocar por `redirect()` em `app/membros/[handle]/page.tsx`:
```tsx
import { redirect } from 'next/navigation';
// ...
if (resposta.tipo === 'movido') redirect(`/membros/@${resposta.handle}`);
```
Se o 308 for desejado para SEO (Fase 6), emita-o num route handler com `Cache-Control: max-age=300`.

### WR-10: Com a API lenta ou fora do ar, qualquer pessoa logada vê o "Painel indisponível" em vez da 404, o que revela que `/admin/papeis` existe

**File:** `apps/web/app/admin/papeis/acesso.ts:24-28`, `apps/web/app/admin/papeis/layout.tsx:22-27` e `53-63`
**Issue:** o D-13 pede 404 "sem revelar que existe" para quem não é admin. `decidirAcesso` devolve `indisponivel` para prazo, rede e 5xx de `GET /me`. Nesse caso `carregarAdmin` não chama `notFound()`. O layout renderiza o card "Painel indisponível", com o `<h1>` e o link "Recarregar" para `/admin/papeis`, e o `generateMetadata` põe o título "Painel indisponível". Isso vale para toda pessoa com cookie de sessão válido (basta ser um usuário comum), num momento em que a Render está acordando (o caso mais comum). O comentário T-03-49 reconhece que a 404 não pode carregar título, mas a ramificação `indisponivel` o carrega. A resposta também sai com status 200, não 404. O vazamento é só da existência da rota (nada de dado), e o fluxo continua fail-closed.
**Fix:** quando a API não confirma o papel, não renderize a casca do painel. Responda com a 404 genérica também no `indisponivel` ao menos para quem não tem confirmação de ser admin. Se a ideia é dar uma mensagem útil a um admin real, pode ser um estado que o servidor só mostre depois de uma confirmação anterior (por exemplo, um cookie assinado de "foi admin"). Alternativa mínima: tratar `indisponivel` como `notFound()` e deixar o admin recarregar.
```ts
if (decisao.estado === 'negado' || decisao.estado === 'indisponivel') notFound();
```

### WR-11: A falha de uma única chamada a `/api/sessao` é guardada em módulo e deixa a pessoa "deslogada" até recarregar a página inteira

**File:** `apps/web/components/conta/menu-conta.tsx:17-28`
**Issue:** `promessa ??= fetch(...).then(...).catch(() => DESLOGADO)` guarda no módulo o resultado de uma tentativa só. Qualquer erro de rede, 500 da própria rota Next ou corpo que não seja JSON (`resposta.json()` lança) vira `DESLOGADO` e fica em cache durante toda a navegação suave. O header mostra então "Entrar com Discord" para quem tem sessão válida, e o `useSessao` (usado também por `AvisoSessao` e `NotaDono`) nunca tenta de novo. O D-30 diz que "deslogado" vale só para sessão inválida, e a falha de leitura deveria manter o último estado conhecido. O `/api/sessao` já degrada bem quando a API da Render está fora, então isso só pega falhas da própria rota ou da rede. Mesmo assim, o efeito é "perdi a sessão" para o usuário.
**Fix:** não guarde a falha em cache e diferencie "não deu para ler" de "deslogado":
```ts
function carregarSessao(): Promise<SessaoWeb | null> {
  promessa ??= fetch('/api/sessao', { cache: 'no-store' })
    .then((r) => (r.ok ? (r.json() as Promise<unknown>) : Promise.reject(new Error('sessao'))))
    .then((corpo) => {
      const lido = sessaoWebSchema.safeParse(corpo);
      if (!lido.success) throw new Error('sessao');
      return lido.data;
    })
    .catch(() => {
      promessa = null; // próxima montagem tenta de novo
      return null;     // sem resposta: o header fica no espaço reservado, não em "Entrar"
    });
  return promessa;
}
```

### WR-12: A "segunda barreira" do destino em `destinoDoSite` aceita caracteres de controle que o navegador transforma em redirecionamento para outro site

**File:** `apps/web/components/conta/conferindo.tsx:9-12`
**Issue:** o comentário afirma que `destinoDoSite` é a "segunda barreira antes de navegar", mas ela só rejeita `//` e `\`. O parser de URL do navegador remove tab, CR e LF antes de interpretar o valor. Verifiquei que `new URL('/\t/evil.com', 'https://a.com').href` resulta em `https://evil.com/`. Logo `window.location.replace('/\t/evil.com')` sai do site. Hoje a primeira barreira (`caminhoSeguro` no servidor, que rejeita `\u0000-\u001f`) impede que esse valor chegue, então não há exploração direta. Mas a camada de defesa em profundidade não protege de fato, e qualquer mudança futura na rota `/api/sessao/conferir` (por exemplo, um destino vindo de outro lugar) deixaria o cliente aberto.
**Fix:** exporte de `lib/safe-next.ts` um predicado de "caminho interno" (as mesmas regras de `caminhoSeguro`, sem o bloqueio de `/entrar` e `/auth`) e use-o aqui:
```ts
// safe-next.ts
export function ehCaminhoInterno(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.startsWith('/') && !raw.startsWith('//')
    && !/[\\\u0000-\u001f\u007f]/.test(raw) && !/%(?:[01][0-9a-f]|7f)/i.test(raw);
}
// conferindo.tsx
const destinoDoSite = (v: unknown) => (ehCaminhoInterno(v) ? v : '/');
```

## Info

### IN-06: O `setAll` do `@supabase/ssr` descarta o segundo argumento (`headers` de `Cache-Control`) no proxy e no cliente de servidor

**File:** `apps/web/proxy.ts:23-31`, `apps/web/lib/supabase/server.ts:63-70`
**Issue:** a biblioteca chama `setAll(cookies, headers)` (`node_modules/@supabase/ssr/dist/main/types.d.ts:48`) com `Cache-Control: private, no-cache, no-store, must-revalidate, max-age=0` (`cookies.js:506`). O objetivo é impedir que um CDN guarde uma resposta que renova a sessão. As duas implementações aqui só recebem `lista`, então esses cabeçalhos nunca vão para a resposta. As rotas hoje são todas dinâmicas e o Next já manda `no-store`, então não há dano visível. A garantia da biblioteca está desligada e depende do comportamento da hospedagem.
**Fix:** aceite o segundo parâmetro e aplique-o à resposta (`Object.entries(headers).forEach(([k, v]) => resposta.headers.set(k, v))`). Nos route handlers e Server Actions, copie-os para a `NextResponse`.

### IN-07: `caminhoSeguro` descarta destinos legítimos com `:` na query e qualquer caminho que comece com `/entrar`

**File:** `apps/web/lib/safe-next.ts:10-14`
**Issue:** a verificação "`:` antes da primeira `/` depois do início" tenta pegar esquema disfarçado, mas a entrada já começa com `/`, então um esquema não é possível. O efeito prático é descartar destinos válidos. Testei `/status?x=1:2` e `/a?u=https://x.com`, que viram `/`, enquanto `/membros/@zeca?ref=a:b` passa por ter uma segunda barra. `raw.startsWith('/entrar')` também bloqueia `/entrarX`. O comportamento é inconsistente e perde a volta do login para páginas com query com `:`. Não há risco de segurança.
**Fix:** remover o bloco do `:` (a regra `startsWith('/') && !startsWith('//')` mais a rejeição de `\` e controles já basta) e comparar `/entrar` por segmento: `raw === '/entrar' || raw.startsWith('/entrar/') || raw.startsWith('/entrar?')`.

### IN-08: O handle da URL não é normalizado, então `/membros/@Zeca` e `/membros/@zeca` são páginas distintas

**File:** `apps/web/app/membros/[handle]/carregar.ts:14`
**Issue:** a API faz `toLowerCase()` (`membros.service.ts:27`) e responde 200 com o handle canônico em minúsculas, mas o web não redireciona para ele. Cada variação de caixa vira uma URL pública válida do mesmo perfil, o que divide os links compartilhados (o D-20 os trata como contrato) e o Open Graph da Fase 6. O `NotaDono` compara com o handle canônico, então continua certo.
**Fix:** em `page.tsx`, se `resposta.tipo === 'perfil'` e o handle da URL decodificado difere de `perfil.handle`, chame `redirect(`/membros/@${perfil.handle}`)` (temporário, vide WR-09).

### IN-09: Rotas de POST respondem 403 sem corpo e o callback deixa a pessoa meio logada em um caminho de falha

**File:** `apps/web/app/api/sair/route.ts:12-14`, `apps/web/app/auth/callback/route.ts:29-33`
**Issue:**

1. `/api/sair` é chamado por um `<form method="post">` nativo. Quando `Origin` não bate com `SITE_URL` (por exemplo, acesso por um alias de domínio que não é o `SITE_URL`), a resposta é uma 403 vazia: a pessoa vê uma página em branco e não consegue sair, o oposto do comentário "Falha do Supabase não pode prender a pessoa na sessão". Não é uma falha de segurança, é um beco sem saída de UX.
2. No callback, se `exchangeCodeForSession` deu certo e `setSession` falha (`erroSessao`), a rota redireciona para `/entrar?erro=falha` sem `signOut`. O cookie `sb-*` gravado pela troca (que ainda inclui `provider_token`, justamente o que o `setSession` serviria para remover) e uma sessão sem perfil ficam no navegador, ao contrário do que o comentário da linha 28 promete.

**Fix:** (1) redirecionar para `/` (ou `/entrar?erro=falha`) com 303 em vez de 403 vazio, ou ao menos devolver um corpo explicativo. (2) no ramo `if (erroSessao)`, chamar `await sb.auth.signOut({ scope: 'local' })` antes do redirect, como já é feito no ramo `desfecho.tipo === 'erro'`.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
