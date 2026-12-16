import { defineConfig, devices } from '@playwright/test';

// E2E dos cenários @e2e de docs/bdd/*.feature.md. Roda só na CI (D-09); o pre-push não usa Playwright.
// Dois projetos: `chromium` (desktop) e `mobile` (Pixel 7, que também usa o Chromium da CI). O movimento
// reduzido vale para todos, para o axe não medir contraste no meio de uma transição de cores.
// Pré-requisitos (a CI faz tudo isso antes de chamar `playwright test`):
//   1. `pnpm turbo run build --filter=@blog/web --filter=@blog/api` (dist da API e .next do web);
//   2. um Postgres de teste com o banco `blog_e2e` migrado (`TEST_DB_NAME=blog_e2e node apps/api/scripts/prepare-test-db.mjs`);
//   3. o harness de auth no ar (D-29, 03-03): `bash apps/web/e2e/support/gotrue.sh up ci` (ou `local`), que sobe o
//      GoTrue real e o Discord falso. O proxy `/auth/v1` (54321) sobe aqui, como webServer.
// Localmente, `bash scripts/e2e-local.sh [arquivo]` faz tudo isso (a autoridade continua sendo a CI).
const API_PORT = 3201;
const WEB_PORT = 3200;
const DEGRADED_WEB_PORT = 3202;
const CLOSED_PORT = 9;
const HOST = '127.0.0.1';

// Constantes de teste do harness de auth (as mesmas de e2e/support/discord.ts). Nenhuma é segredo real.
const SUPABASE_URL = `http://${HOST}:54321`;
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TESTKEY_abc123XYZ';
const DISCORD_INVITE_URL = 'https://discord.gg/convite-e2e';

// Credencial só de teste local: o papel `app_api` do banco descartável criado por prepare-test-db.mjs.
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgresql://app_api:app_api_local_test@127.0.0.1:54329/blog_e2e';

const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  // Um worker só: o Discord falso e o banco de identidade são compartilhados, e os testes de bootstrap (D-09)
  // e de último admin (D-10) precisam de um estado conhecido; `resetIdentidade()` entre testes paralelos correria.
  workers: 1,
  globalSetup: './e2e/support/global-setup.ts',
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://${HOST}:${WEB_PORT}`,
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      // Proxy de prefixo `/auth/v1` -> GoTrue (9999). O supabase-js sempre fala com `<SUPABASE_URL>/auth/v1`.
      command: 'node e2e/support/auth-proxy.mjs',
      url: `http://${HOST}:54321/__proxy/saude`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      // API compilada, carregada como em produção (`--import ./dist/instrument.js`).
      command: 'node --enable-source-maps --import ./dist/instrument.js dist/main.js',
      cwd: '../api',
      url: `http://${HOST}:${API_PORT}/health/live`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: {
        PORT: String(API_PORT),
        GIT_SHA: 'e2e-sha',
        NODE_ENV: 'test',
        DATABASE_URL,
        SENTRY_DSN: '',
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        DISCORD_API_BASE: 'http://127.0.0.1:9876/api',
        DISCORD_BOT_TOKEN: 'bot-token-e2e',
        DISCORD_GUILD_ID: '300000000000000001',
        DISCORD_MEMBER_ROLE_IDS: '200000000000000001',
        BOOTSTRAP_ADMIN_DISCORD_IDS: '100000000000000001',
        // A rotina de conferência fica desligada: os testes disparam a conferência de propósito.
        DISCORD_SYNC_ENABLED: 'false',
      },
    },
    {
      // Web normal: o servidor do Next (BFF) fala com a API; o navegador nunca chama a API.
      command: `pnpm exec next start -p ${WEB_PORT} -H ${HOST}`,
      url: `http://${HOST}:${WEB_PORT}/`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: {
        API_URL: `http://${HOST}:${API_PORT}`,
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        DISCORD_INVITE_URL,
        SITE_URL: `http://${HOST}:${WEB_PORT}`,
        SENTRY_DSN: '',
        NEXT_PUBLIC_SENTRY_DSN: '',
      },
    },
    {
      // Web degradado (D-03): a mesma build apontada para uma porta fechada, como se a API tivesse caído.
      command: `pnpm exec next start -p ${DEGRADED_WEB_PORT} -H ${HOST}`,
      url: `http://${HOST}:${DEGRADED_WEB_PORT}/`,
      reuseExistingServer: !isCI,
      timeout: 60_000,
      env: {
        API_URL: `http://${HOST}:${CLOSED_PORT}`,
        SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY,
        DISCORD_INVITE_URL,
        SITE_URL: `http://${HOST}:${DEGRADED_WEB_PORT}`,
        SENTRY_DSN: '',
        NEXT_PUBLIC_SENTRY_DSN: '',
      },
    },
  ],
});
