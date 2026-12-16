# Fase 3: Login com Discord e controle de acesso - Mapa de padrões

**Mapeado:** 2026-12-04
**Arquivos analisados:** 41 (novos ou modificados)
**Análogos encontrados:** 33 / 41 (os outros 8 são código novo sem par; ver "Sem análogo")

Todos os caminhos de análogo abaixo foram listados por `git ls-files` (rastreados). Nenhum é espelho gitignored.

## Classificação dos arquivos

| Arquivo novo/modificado | Papel | Fluxo de dados | Análogo mais próximo | Qualidade |
|---|---|---|---|---|
| `packages/shared/src/auth.ts` | contrato (Zod) | transform | `packages/shared/src/status.ts` | exato |
| `packages/shared/src/perfil.ts` | contrato (Zod) | transform | `packages/shared/src/status.ts` | exato |
| `packages/shared/src/papeis.ts` | contrato (Zod) | transform | `packages/shared/src/status.ts` | exato |
| `packages/shared/src/*.test.ts` | teste | transform | `packages/shared/src/status.test.ts` | exato |
| `apps/api/src/config/env.ts` (modifica) | config | transform | ele mesmo (`emptyToUndefined`/`digitsOnly`) | exato |
| `apps/api/prisma/migrations/2026120x_identidade/migration.sql` | migration | CRUD | `apps/api/prisma/migrations/20261117120000_baseline/migration.sql` | exato |
| `apps/api/prisma/schema.prisma` (modifica) | model | CRUD | ele mesmo (`Heartbeat`) | exato |
| `apps/api/src/auth/jwt-verifier.ts`, `auth.guard.ts`, `roles.guard.ts`, decorators | middleware/guard | request-response | `apps/api/src/app.setup.ts` (config HTTP) + `app.module.ts` (APP_FILTER) | parcial |
| `apps/api/src/identidade/*.controller.ts` (`/me`, `/membros`, `/admin`) | controller | request-response | `apps/api/src/status/status.controller.ts` | papel igual |
| `apps/api/src/identidade/*.service.ts` | service | CRUD (transacional) | `apps/api/src/status/status.service.ts` + `prisma/prisma.service.ts` | papel igual |
| `apps/api/src/discord/discord.client.ts` | service (cliente externo) | request-response | `apps/web/lib/api.ts` (resultado tipado sem lançar) | parcial |
| `apps/api/src/discord/discord-sync.scheduler.ts` | service | batch / event-driven | nenhum | sem análogo |
| `apps/api/src/supabase/supabase-auth.client.ts` | service (cliente externo) | request-response | `apps/web/lib/api.ts` | parcial |
| `apps/api/src/app.module.ts` (modifica) | config (DI) | n/a | ele mesmo | exato |
| `apps/api/src/app.setup.ts` (modifica) | config | n/a | ele mesmo | exato |
| `apps/api/test/*.http-spec.ts` (JWT negativo, papéis) | teste HTTP | request-response | `apps/api/test/security.http-spec.ts` | exato |
| `apps/api/test/*.int-spec.ts` (RLS novas, último admin concorrente) | teste integração | CRUD | `apps/api/test/rls.int-spec.ts` | exato |
| `apps/api/scripts/verify-db-security.mjs` (modifica) | utilitário | batch | ele mesmo (`PROTECTED_TABLES`) | exato |
| `apps/web/lib/supabase/server.ts`, `session.ts`, `lib/safe-next.ts` | utilitário | request-response | `apps/web/lib/api.ts` | parcial |
| `apps/web/lib/api.ts` (modifica: chamadas com Bearer) | utilitário | request-response | ele mesmo (`getStatus`) | exato |
| `apps/web/proxy.ts` | middleware | request-response | nenhum (Next 16 `proxy.ts`) | sem análogo |
| `apps/web/app/entrar/{page,iniciar/route,conferindo/page}.tsx` | página/route handler | request-response | `apps/web/app/status/page.tsx` | papel igual |
| `apps/web/app/auth/callback/route.ts`, `app/api/{sessao,sair}/route.ts` | route handler | request-response | nenhum (primeiros Route Handlers) | sem análogo |
| `apps/web/app/membros/[handle]/page.tsx` | página (RSC dinâmico) | request-response | `apps/web/app/status/page.tsx` | exato |
| `apps/web/app/admin/papeis/{page,insignias/page,historico/page}.tsx` | página + Server Actions | CRUD | `apps/web/app/status/page.tsx` | papel igual |
| `apps/web/components/conta/*` (MenuConta, botão Entrar) | componente client | request-response | `apps/web/components/mobile-menu.tsx` | exato |
| `apps/web/components/admin/*`, perfil, insígnia | componente | CRUD | `apps/web/components/ui/card.tsx`, `reading-page.tsx` | papel igual |
| `apps/web/components/site-header.tsx`, `mobile-menu.tsx`, `lib/nav.ts` (modificam) | componente | n/a | eles mesmos | exato |
| `apps/web/lib/contrast.ts` (modifica: `corDaInsignia`) | utilitário | transform | ele mesmo | exato |
| `apps/web/lib/security-headers.ts` (modifica) | config | n/a | ele mesmo | exato |
| `apps/web/lib/conteudo.ts` + `app/privacidade/page.tsx` (modificam) | conteúdo | n/a | eles mesmos | exato |
| `apps/web/e2e/{login,logout,gate-membro,papeis}.spec.ts` | teste E2E | request-response | `apps/web/e2e/status.spec.ts` + `e2e/helpers.ts` | exato |
| `apps/web/e2e/support/{fake-discord.mjs,auth-proxy.mjs,db.ts}` | utilitário de teste | request-response | nenhum | sem análogo |
| `apps/web/playwright.config.ts` (modifica) | config | n/a | ele mesmo (3 `webServer`) | exato |
| `docs/bdd/{login,gate-membro,papeis}.feature.md` | especificação | n/a | `docs/bdd/status.feature.md` | exato |
| `.github/workflows/ci.yml` (modifica: GoTrue + Discord falso) | config CI | batch | ele mesmo | exato |

## Atribuição de padrões

### `packages/shared/src/{auth,perfil,papeis}.ts` (contrato Zod, transform)

**Análogo:** `packages/shared/src/status.ts` (1-23)

**Padrão central** (SDD: schema exportado + tipos inferidos; `strictObject` para entrada, regra de evolução "campo novo entra opcional"):
```typescript
import { z } from 'zod';

export const statusQuerySchema = z.strictObject({
  detail: z.enum(['basic', 'full']).default('basic'),
});

export const statusResponseSchema = z.object({
  service: z.literal('api'),
  version: z.string().min(1),
  time: z.iso.datetime(),
  dbLatencyMs: z.number().int().nonnegative().optional(),
});

export type StatusQuery = z.input<typeof statusQuerySchema>;
export type StatusQueryParsed = z.output<typeof statusQuerySchema>;
export type StatusResponse = z.infer<typeof statusResponseSchema>;
```
Aplicar: `papelSchema = z.enum(['none','moderator','admin'])`, `podePublicar()` e `temPerfilPublico()` como funções puras (RESEARCH "Contrato compartilhado"), handle `^[a-z0-9_.]{2,32}$`, `z.strictObject` em toda mutação do painel. Teste ao lado no estilo de `status.test.ts` (RED primeiro). O consumo é por subpath `@blog/shared/status`, então registrar `auth`, `perfil`, `papeis` nos `exports` de `packages/shared/package.json`.

---

### `apps/api/src/config/env.ts` (modifica; config, transform)

**Análogo:** o próprio arquivo (36-73)

**Padrão** (toda chave nova passa por `emptyToUndefined`; lista separada por vírgula usa o molde de `corsOrigins`; `superRefine` para exigência em produção):
```typescript
DEBUG_ROUTES_ENABLED: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
SENTRY_DSN: z.preprocess(emptyToUndefined, z.url().optional()),
// ...
.superRefine((env, ctx) => {
  if (env.NODE_ENV === 'production' && env.DATABASE_URL === undefined) {
    ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'obrigatória quando NODE_ENV=production' });
  }
});
```
Adicionar: `SUPABASE_URL`/`SUPABASE_JWKS_URL`/`SUPABASE_ISSUER`, `SUPABASE_PUBLISHABLE_KEY`, `DISCORD_BOT_TOKEN`, `DISCORD_GUILD_ID`, `DISCORD_MEMBER_ROLE_IDS` (lista, molde `corsOrigins`, com regex snowflake `^\d{17,20}$`), `BOOTSTRAP_ADMIN_DISCORD_IDS` (idem), `DISCORD_API_BASE` (padrão `https://discord.com/api`). Falha fechada: em `production` exigir os de auth no `superRefine`. A mensagem de erro nunca cita o valor (segredos), como em `loadEnv` (85-90). Atualizar `env.spec.ts` no mesmo commit.

---

### `apps/api/prisma/migrations/2026120x_identidade/migration.sql` (migration, CRUD)

**Análogo:** `apps/api/prisma/migrations/20261117120000_baseline/migration.sql` (20-36)

**Padrão RLS + grants mínimos por tabela** (copiar o bloco para `profiles`, `profile_handles`, `discord_roles`, `role_changes`, `sync_state`):
```sql
CREATE TABLE heartbeat (
  id      smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  beat_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE heartbeat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON heartbeat FROM anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO app_api;
GRANT SELECT ON heartbeat TO app_api;
CREATE POLICY heartbeat_app_api_select ON heartbeat FOR SELECT TO app_api USING (true);
```
Notas: `sync_state` reaproveita o molde `id smallint ... CHECK (id = 1)`. Uma `POLICY ... FOR <cmd> TO app_api` por comando concedido. `role_changes`: só `GRANT SELECT, INSERT` + trigger `BEFORE UPDATE OR DELETE OR TRUNCATE` que lança exceção (D-11, one-way). `GRANT UPDATE (colunas)` em `profiles` sem `auth_user_id`/`discord_id`. Trigger do último admin com `pg_advisory_xact_lock` (RESEARCH Pattern 6). Os defaults do baseline (`ALTER DEFAULT PRIVILEGES ... REVOKE`) já fazem tabela nova nascer sem acesso a `anon`/`authenticated`, mas o `REVOKE ALL` explícito continua por tabela. Há outra migration (`20261122120000_revoke_function_execute`) a seguir como padrão para funções/triggers criados (revogar `EXECUTE` de `anon`/`authenticated`/`service_role`); ler antes de escrever as funções.

---

### `apps/api/src/auth/*` (guard global, resolver injetável)

**Análogos:** `apps/api/src/app.module.ts` (providers com token `Symbol` e `APP_*`), `apps/api/src/config/env.ts` (4: `APP_ENV = Symbol('APP_ENV')`)

**Injeção por símbolo + `APP_FILTER`** (mesma forma para `APP_GUARD` e `JWT_KEY_RESOLVER`):
```typescript
providers: [
  { provide: APP_ENV, useValue: env },
  { provide: APP_FILTER, useClass: SentryGlobalFilter },
  StatusService,
  ...databaseProviders,
],
```
Aplicar: `{ provide: JWT_KEY_RESOLVER, useValue: opts.keyResolver ?? remoteResolver(env.SUPABASE_JWKS_URL) }` com override pelos testes (padrão `AppModule.forRoot(env, options)` com `options` só para teste, como `logDestination`). Ordem dos `APP_GUARD`: Auth, Throttler, Roles. Código de `verifySupabaseJwt` e `AuthGuard`: usar literalmente RESEARCH Pattern 3 e "Esqueleto do guard". `@Public()` em `StatusController`, `HealthController` e `/membros/:handle`; `DebugController` fica atrás de `DEBUG_ROUTES_ENABLED` (conferir que continua coerente com o guard).

**Pino/redact:** `REDACT_PATHS` em `app.module.ts` (31-40) já cobre `authorization` e `cookie`; acrescentar `*.access_token`, `*.refresh_token`, `*.botToken` se o novo código logar objetos.

---

### `apps/api/src/identidade/*.controller.ts` (controller, request-response)

**Análogo:** `apps/api/src/status/status.controller.ts` (1-18)

**Imports + validação de entrada e saída pelo contrato:**
```typescript
import { Controller, Get, Query } from '@nestjs/common';
import { statusQuerySchema, statusResponseSchema, type StatusQueryParsed, type StatusResponse } from '@blog/shared/status';
import { StatusService } from './status.service.js';

@Controller()
export class StatusController {
  constructor(private readonly status: StatusService) {}

  @Get('status')
  async get(@Query({ schema: statusQuerySchema }) q: StatusQueryParsed): Promise<StatusResponse> {
    // A saída também passa pelo contrato: a API nunca responde fora do que o web espera.
    return statusResponseSchema.parse(await this.status.snapshot(q.detail));
  }
}
```
Aplicar: imports ESM com `.js`, `@Body({ schema })` e `@Query({ schema })` em toda rota, saída por `schema.parse`. Controllers finos (sem regra), regra no service. `@Roles('admin')` nas rotas `/admin/*`. Erros de domínio (`ultimo_admin` 409, `sem_identidade_discord` 403) como exceções Nest com código estável vindo de `packages/shared/src/papeis.ts`.

---

### `apps/api/src/identidade/*.service.ts` e `prisma` (service, CRUD transacional)

**Análogo:** `apps/api/src/prisma/prisma.service.ts` (9-27) e `apps/api/src/status/status.service.ts` (token `DATABASE_PROBE` para trocar a dependência)

**Padrão de injeção de env e do cliente** (preguiçoso; a API sobe sem banco):
```typescript
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(APP_ENV) env: AppEnv) { /* adapter PrismaPg, pool max 5 */ }
}
```
Aplicar: serviços recebem `PrismaService`; mudanças de papel usam `prisma.$transaction` + `$queryRaw\`SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))\`` (RESEARCH Pattern 6). Atenção: em `AppModule.forRoot`, `PrismaService` só é registrado quando há `DATABASE_URL` (`databaseProviders`, linhas 54-57); os módulos novos precisam do mesmo desvio (sem banco, rotas autenticadas respondem 503, nunca liberam). Mudanças automáticas de membro gravam `role_changes` com `actor_kind = 'discord_sync'` só quando o estado muda (A4).

---

### `apps/api/src/discord/discord.client.ts` e `supabase/supabase-auth.client.ts` (cliente externo, request-response)

**Análogo:** `apps/web/lib/api.ts` (21-71): único cliente HTTP existente; função que **nunca lança** e devolve união discriminada, com prazo garantido por corrida.

**Padrão** (copiar a forma do resultado e do prazo):
```typescript
export type StatusResult =
  { ok: true; data: StatusResponse } | { ok: false; reason: StatusFailureReason };

const signal = AbortSignal.timeout(timeoutMs);
const deadline = new Promise<never>((_, reject) => {
  signal.addEventListener('abort', () => reject(signal.reason), { once: true });
});
deadline.catch(() => undefined);
...
const parsed = statusResponseSchema.safeParse(body);
if (!parsed.success) return { ok: false, reason: 'invalid' };
```
Aplicar: `DiscordClient` devolve `{ kind: 'membro' | 'nao-membro' | 'falha' }` (D-04: só os dois primeiros mudam estado; ver RESEARCH Pattern 5). `SupabaseAuthClient` faz `GET {SUPABASE_URL}/auth/v1/user` com `fetch` nativo (sem instalar `supabase-js` na API) e valida a resposta com Zod. `fetchImpl` injetável como em `GetStatusDeps` para testes unitários sem rede.

---

### `apps/api/src/discord/discord-sync.scheduler.ts` e `fake-discord.mjs`

Sem análogo (ver seção própria). Usar RESEARCH Pitfall 10 (`@Interval` + `sync_state` + `pg_try_advisory_lock`).

---

### `apps/api/test/*.http-spec.ts` (teste HTTP de JWT/papéis)

**Análogo:** `apps/api/test/security.http-spec.ts` (1-30)

**Padrão** (módulo de teste com rota-sonda, `loadEnv` explícito, `configureApp` igual à produção):
```typescript
async function createApp(overrides: Record<string, string> = {}): Promise<NestExpressApplication> {
  const env = loadEnv({ GIT_SHA: 'testsha0107', NODE_ENV: 'test', CORS_ORIGINS: ALLOWED_ORIGIN, ...overrides });
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.forRoot(env)],
    controllers: [IpProbeController],
  }).compile();
  ...
}
```
Aplicar: `AppModule.forRoot(env, { keyResolver: createLocalJWKSet(...) })` com `generateKeyPair('ES256')`; tokens negativos (issuer, audience, alg, `kid`, expirado, `alg:none`, HS256) todos 401 sem corpo detalhado; JWT sem identidade Discord em `POST /me/sessao` ⇒ 403; teste de contrato com `user_metadata` adulterado mantendo o `discord_id` da identidade (Pitfall 1). Banco real via `supertest` + Postgres da CI, sem mock de Prisma.

---

### `apps/api/test/*.int-spec.ts` (RLS das tabelas novas, último admin)

**Análogo:** `apps/api/test/rls.int-spec.ts` (1-60)

**Padrão** (`sqlState`, `withClient`, `SET LOCAL ROLE` dentro de transação, `inject('adminDbUrl')`):
```typescript
const state = await withClient(inject('adminDbUrl'), async (client) => {
  await client.query('BEGIN');
  try {
    await client.query(`SET LOCAL ROLE ${role}`);
    const who = await client.query('SELECT current_user AS name');
    expect(who.rows[0].name).toBe(role);
    return await sqlState(client.query('SELECT * FROM heartbeat'));
  } finally { await client.query('ROLLBACK'); }
});
expect(state).toBe('42501');
```
Aplicar: repetir por tabela nova (`anon`/`authenticated` ⇒ `42501`); `role_changes`: `UPDATE`/`DELETE`/`TRUNCATE` como `app_api` falham; teste de duas transações concorrentes derrubando admins (uma deve falhar com `ultimo_admin`, Pitfall 11). Também atualizar `PROTECTED_TABLES` em `apps/api/scripts/verify-db-security.mjs:21` (`['heartbeat', '_prisma_migrations']`) com as tabelas novas.

---

### `apps/web/lib/supabase/server.ts`, `session.ts`, `lib/safe-next.ts` (utilitários)

**Análogo:** `apps/web/lib/api.ts` (estilo: função pura/injetável, `deps` opcionais, nunca lança, URL de `process.env` sem prefixo público). Cliente Supabase e `safeNext()`: RESEARCH Pattern 1 e "Rota de início do login". `safeNext` com testes ao lado (`lib/safe-next.test.ts`), no padrão dos `*.test.ts` de `lib/` (ex.: `lib/api.test.ts`).

`lib/api.ts` (modifica): acrescentar funções com `Authorization: Bearer` reaproveitando o mesmo molde (`AbortSignal.timeout` + corrida, `cache: 'no-store'`, `safeParse` do contrato compartilhado). Prazo de 3 s em `/api/sessao` e ~8 s no callback (D-30, Pitfall 6).

---

### `apps/web/app/membros/[handle]/page.tsx`, `app/entrar/*/page.tsx`, `app/admin/papeis/**/page.tsx` (RSC dinâmicos)

**Análogo:** `apps/web/app/status/page.tsx` (1-40)

**Padrão** (metadata `noindex`, `force-dynamic`, `searchParams` como `Promise`, degradação com 200, `Card`, `data-testid`):
```typescript
export const metadata: Metadata = { title: 'Status do serviço', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface StatusProps { searchParams: Promise<{ detail?: string | string[] }>; }

export default async function StatusPage({ searchParams }: StatusProps) {
  const params = await searchParams;
  const result = await getStatus(detail);
  if (!result.ok) { return (<Card className="mx-auto max-w-190"><CardContent className="flex flex-col gap-4">...</CardContent></Card>); }
```
Aplicar: `params` também é `Promise` no Next 16 (`await params`); `/membros/[handle]`: `decodeURIComponent`, exigir prefixo `@`, `notFound()` e `permanentRedirect()` (Pitfall 7); `/admin/papeis*`: `robots noindex`, `notFound()` para não-admin (D-13), Server Actions para mutações. Páginas de leitura (perfil) podem usar `ReadingPage` (`components/reading-page.tsx`).

---

### `apps/web/components/conta/*` (MenuConta, botão Entrar; componente client)

**Análogo:** `apps/web/components/mobile-menu.tsx` (1-60)

**Padrão** (disclosure local sem Radix: `useState`, `useRef`, Esc só com foco dentro do contêiner, função pura exportada e testável):
```typescript
'use client';
export function escapeClosesMenu(key: string, root: Element | null, active: Node | null): boolean {
  return key === 'Escape' && root !== null && active !== null && root.contains(active);
}
export function MobileMenu({ panelId = 'menu-principal' }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; /* keydown Esc fecha e devolve foco */ }, [open]);
```
Aplicar: menu do avatar reaproveita essa mecânica (Esc, foco de volta, `aria-controls`). `MenuConta` faz `fetch('/api/sessao', { cache: 'no-store' })` no `useEffect` e tem estados `desconhecido`/`logado`/`deslogado` (Pattern 2); com API fora mostra só avatar/nome do cookie + "Sair" (D-30). Teste ao lado no estilo de `mobile-menu.test.tsx`.

**Modifica `site-header.tsx`** (21-51): o slot da conta entra no `<div className="ml-auto flex items-center gap-4">` (linha 40) **fora** da `<nav aria-label="Principal">` (linha 41), para `navegacao.spec.ts:17` (`toHaveCount(3)`) continuar valendo (Pitfall 13). `nav.ts` (`NAV_ITEMS`, `navItemClassName`) fornece a classe das pílulas do botão Entrar; o painel ☰ ganha o item Entrar com a variante `panel`.

---

### `apps/web/lib/contrast.ts` (modifica: `corDaInsignia`)

**Análogo:** o próprio arquivo (5-22): reutilizar `relativeLuminance` e `contrastRatio` (já testados), adicionar `corDaInsignia(hex, tema)` como função pura que escurece/clareia até AA; teste em `lib/contrast.test.ts`. A cor chega ao SVG como atributo `fill` (sem `style=`, por causa da CSP).

---

### `apps/web/lib/security-headers.ts` (modifica) e teste

**Análogo:** o próprio arquivo, linha 54: `"img-src 'self' data: blob:"` vira `"img-src 'self' data: blob: https://cdn.discordapp.com"`. O teste correspondente é `lib/security-headers.test.ts:62` (Pitfall 13): alterar no mesmo commit (RED primeiro). Nenhuma outra origem nova.

---

### `apps/web/lib/conteudo.ts` + `app/privacidade/page.tsx`

**Análogo:** o próprio par. A página só renderiza `PRIVACIDADE` (`titulo`, `abertura`, `secoes[{titulo, itens?, paragrafos?}]`); a mudança é só de dados em `conteudo.ts` e nos testes `lib/conteudo.test.ts` e `app/privacidade/page.test.tsx`. Texto proposto pelo Claude e aprovado pelo autor em checkpoint (D-28).

---

### `apps/web/e2e/{login,logout,gate-membro,papeis}.spec.ts` (E2E)

**Análogo:** `apps/web/e2e/status.spec.ts` (1-60) e `e2e/helpers.ts`

**Padrão** (nome do `test()` = cenário BDD com tag `@e2e`; `data-testid` estáveis; axe em cada tela):
```typescript
import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './helpers';

test('@e2e API e banco no ar', async ({ page }) => {
  await page.goto('/status');
  await expect(page.getByTestId('api-db')).toHaveText('up');
  await expectNoAxeViolations(page);
});
```
Aplicar: login percorre `/entrar/iniciar` → GoTrue → Discord falso → `/auth/callback`; teste de cookie: `document.cookie` sem `sb-` e `context.cookies()` com `httpOnly: true` (Pitfall 3) e sem `provider_token` (Pitfall 4). Servidor "degradado" segue o padrão da porta fechada (`DEGRADED_URL` + `CLOSED_PORT`) para o cenário D-30. Atualizar `navegacao.spec.ts:30` (Pitfall 13).

**`playwright.config.ts` (modifica):** acrescentar `webServer` para o Discord falso e o proxy `/auth/v1` e variáveis `SUPABASE_*`, `DISCORD_*`, `SITE_URL` nos `env` da API e do web; GoTrue sobe na CI (container, D-29), não no Playwright. Molde: bloco `webServer` da API (linhas 37-52).

---

### `docs/bdd/{login,gate-membro,papeis}.feature.md`

**Análogo:** `docs/bdd/status.feature.md` (1-20): cabeçalho explicando as tags (`@integration`, `@e2e`), "Como/Quero/Para", e seções `## Cenário:` com `Tags:` e passos **Dado/Quando/Então**. Escrever antes dos testes.

---

## Padrões compartilhados

### Contrato Zod único (SDD)
**Fonte:** `packages/shared/src/status.ts`. **Aplicar a:** todo controller da API (entrada e saída) e todo cliente do web (`safeParse`).

### Config por ambiente com falha rápida
**Fonte:** `apps/api/src/config/env.ts` (`emptyToUndefined`, `digitsOnly`, `loadEnv` sem eco de valores). **Aplicar a:** toda variável nova da API; no web, ler `process.env.X` sem prefixo público (`API_URL` no `lib/api.ts`), exceto o link de convite do Discord (D-24), que é configurável pelo ambiente do web.

### Cliente externo que nunca lança
**Fonte:** `apps/web/lib/api.ts`. **Aplicar a:** `DiscordClient`, `SupabaseAuthClient`, chamadas do BFF à API.

### RLS e grants mínimos na própria migration
**Fonte:** `apps/api/prisma/migrations/20261117120000_baseline/migration.sql` (27-36). **Aplicar a:** toda tabela nova + atualizar `PROTECTED_TABLES` e `rls.int-spec.ts`.

### Cobertura BDD → teste
**Fonte:** `docs/bdd/status.feature.md` + `apps/web/e2e/status.spec.ts`. **Aplicar a:** cada cenário vira `.feature.md` antes do teste, com o nome do `test()` igual ao do cenário.

### Logs sem segredo
**Fonte:** `REDACT_PATHS` em `apps/api/src/app.module.ts:31-40`. **Aplicar a:** qualquer log novo na API (nunca registrar `Authorization`, token do bot, `provider_token`).

## Sem análogo

Planner deve usar os padrões do RESEARCH.md:

| Arquivo | Papel | Fluxo | Motivo / onde buscar |
|---|---|---|---|
| `apps/web/proxy.ts` | middleware | request-response | Não há `middleware.ts`/`proxy.ts`; RESEARCH Pattern 2 (matcher `['/admin/:path*','/entrar/:path*']`, `getClaims()`) |
| `apps/web/app/auth/callback/route.ts`, `app/entrar/iniciar/route.ts`, `app/api/{sessao,sair}/route.ts` | route handler | request-response | Primeiros Route Handlers do web; RESEARCH Pattern 1, "Rota de início do login", Pitfalls 4 e 6 |
| `apps/api/src/discord/discord-sync.scheduler.ts` | service | batch | Nenhum `@nestjs/schedule` hoje; RESEARCH Pitfalls 9 e 10 |
| `apps/api/src/auth/jwt-verifier.ts` | utilitário | request-response | Sem verificação de JWT hoje; RESEARCH Pattern 3 |
| `apps/web/e2e/support/{fake-discord.mjs,auth-proxy.mjs,db.ts}` | utilitário de teste | request-response | Nenhum servidor falso; RESEARCH "GoTrue para o E2E" e Standard Stack |
| Container GoTrue na CI (`.github/workflows/ci.yml`) | config CI | batch | Ler o `ci.yml` atual (já sobe `supabase/postgres` e o job `postgrest-anon`) e acrescentar o serviço; comandos em RESEARCH "GoTrue para o E2E" |
| `docs/runbooks/` (desligar provedor email, ativar e-mail opcional, IDs do bot) | documentação | n/a | Seguir `docs/runbooks/render.md`/`backup-restore.md`; tarefas manuais do RESEARCH Pitfalls 2 e 12 |
| Server Actions do painel | action | CRUD | Nenhuma Server Action hoje; Next 16 docs em `node_modules/next/dist/docs` |

## Metadados

**Escopo de busca de análogos:** `apps/api/{src,test,scripts,prisma}`, `apps/web/{app,components,lib,e2e}`, `packages/shared/src`, `docs/bdd`
**Arquivos lidos:** 14 (CONTEXT, RESEARCH parcial até a linha 534 de 717, `env.ts`, `app.module.ts`, `status.controller.ts`, baseline `migration.sql`, `prisma.service.ts`, `status.ts`, `lib/api.ts`, `site-header.tsx`, `mobile-menu.tsx`, `nav.ts`, `contrast.ts`, `status.spec.ts`/`helpers.ts`, `rls.int-spec.ts`, `security.http-spec.ts`, `playwright.config.ts`)
**Lacunas:** RESEARCH linhas 535-717 (Assumptions, Open Questions, validação) não foram lidas; `ci.yml`, `capa`/`navegacao` specs e a migration `20261122120000_revoke_function_execute` só foram citados por nome (planner deve abri-los na tarefa correspondente).
**Data da extração:** 2026-12-04
