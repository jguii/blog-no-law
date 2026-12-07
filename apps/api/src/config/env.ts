import { readFileSync } from 'node:fs';
import { z } from 'zod';

export const APP_ENV = Symbol('APP_ENV');

// Origin = esquema https + host [+ porta], sem caminho nem barra final.
const ORIGIN_PATTERN =
  /^https:\/\/[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:\d{1,5})?$/i;

// Painéis de PaaS costumam deixar variáveis opcionais em branco: vazio vale como ausente.
const emptyToUndefined = (value: unknown): unknown => (value === '' ? undefined : value);

// Inteiros de ambiente: apara espaço/quebra de linha (vazio após aparar vale como ausente) e
// exige só dígitos decimais. `Number(' ')` é 0 e `Number('0x2')` é 2, o que desligaria o trust
// proxy ou aceitaria notação inesperada; qualquer outra coisa vira NaN e falha citando a chave.
const digitsOnly = (value: unknown): unknown => {
  const v = emptyToUndefined(typeof value === 'string' ? value.trim() : value);
  return typeof v === 'string' && !/^\d+$/.test(v) ? Number.NaN : v;
};

const corsOrigins = z
  .string()
  .default('')
  .transform((raw) =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  )
  .pipe(
    z.array(
      z.string().regex(ORIGIN_PATTERN, 'deve ser um origin https://host[:porta], sem caminho'),
    ),
  );

// Snowflake do Discord: inteiro decimal de 17 a 20 dígitos. A mensagem nunca ecoa o valor.
const SNOWFLAKE_PATTERN = /^\d{17,20}$/;
const snowflake = z.string().regex(SNOWFLAKE_PATTERN, 'deve ser um snowflake do Discord');

// Lista de snowflakes separada por vírgula (D-01, D-09): apara cada item, ignora vazios.
const snowflakeList = z
  .string()
  .default('')
  .transform((raw) =>
    raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  )
  .pipe(z.array(snowflake));

export const envSchema = z
  .object({
    // Toda chave passa por emptyToUndefined (WR-01): vazio cai no default ou em "ausente",
    // nunca em 0 (`z.coerce.number()` faria '' virar 0) nem em erro de boot.
    PORT: z.preprocess(digitsOnly, z.coerce.number().int().min(1).max(65535).default(3001)),
    NODE_ENV: z.preprocess(
      emptyToUndefined,
      z.enum(['development', 'test', 'production']).default('development'),
    ),
    GIT_SHA: z.preprocess(emptyToUndefined, z.string().min(1).default('dev')),
    // Saltos de proxy confiáveis (D-02): 1 atrás da Render; nunca `true`.
    TRUST_PROXY_HOPS: z.preprocess(digitsOnly, z.coerce.number().int().min(0).max(3).default(1)),
    CORS_ORIGINS: z.preprocess(emptyToUndefined, corsOrigins),
    LOG_LEVEL: z.preprocess(
      emptyToUndefined,
      z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    ),
    // z.stringbool entende 'true'/'false' de verdade; Boolean('false') seria true.
    DEBUG_ROUTES_ENABLED: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
    DATABASE_URL: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .regex(/^postgres(ql)?:\/\//, 'deve começar com postgres:// ou postgresql://')
        .optional(),
    ),
    SENTRY_DSN: z.preprocess(emptyToUndefined, z.url().optional()),
    SENTRY_ENVIRONMENT: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    // Login com Discord (fase 3). Em produção essas chaves são obrigatórias (superRefine abaixo).
    SUPABASE_URL: z.preprocess(
      emptyToUndefined,
      z
        .url({ protocol: /^https?$/ })
        .refine((url) => !url.endsWith('/'), 'não pode terminar com barra')
        .optional(),
    ),
    SUPABASE_PUBLISHABLE_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    DISCORD_BOT_TOKEN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    DISCORD_GUILD_ID: z.preprocess(emptyToUndefined, snowflake.optional()),
    // Cargos que fazem do usuário membro do clã (D-01) e donos do primeiro admin (D-09).
    DISCORD_MEMBER_ROLE_IDS: z.preprocess(emptyToUndefined, snowflakeList),
    BOOTSTRAP_ADMIN_DISCORD_IDS: z.preprocess(emptyToUndefined, snowflakeList),
    DISCORD_API_BASE: z.preprocess(emptyToUndefined, z.url().default('https://discord.com/api')),
    DISCORD_SYNC_ENABLED: z.preprocess(emptyToUndefined, z.stringbool().default(true)),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') {
      return;
    }
    // Produção falha fechada (SEC-01, D-01): sem auth e sem bot configurados a API não sobe.
    // BOOTSTRAP_ADMIN_DISCORD_IDS fica de fora: só vale enquanto não existe admin (D-09).
    const obrigatorias = {
      DATABASE_URL: env.DATABASE_URL,
      SUPABASE_URL: env.SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY,
      DISCORD_BOT_TOKEN: env.DISCORD_BOT_TOKEN,
      DISCORD_GUILD_ID: env.DISCORD_GUILD_ID,
      DISCORD_MEMBER_ROLE_IDS: env.DISCORD_MEMBER_ROLE_IDS.length === 0 ? undefined : true,
    };
    for (const [chave, valor] of Object.entries(obrigatorias)) {
      if (valor === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [chave],
          message: 'obrigatória quando NODE_ENV=production',
        });
      }
    }
    if (env.SUPABASE_URL !== undefined && !env.SUPABASE_URL.startsWith('https:')) {
      ctx.addIssue({
        code: 'custom',
        path: ['SUPABASE_URL'],
        message: 'deve usar https: quando NODE_ENV=production',
      });
    }
  });

export type AppEnv = z.output<typeof envSchema> & { version: string };

// `src/config` e `dist/config` ficam na mesma profundidade, então o mesmo caminho serve nos dois.
function readPackageVersion(): string {
  const raw = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  return (JSON.parse(raw) as { version: string }).version;
}

// Falha rápida no boot. A mensagem só traz `chave: motivo`; o valor recebido nunca entra
// (DATABASE_URL e SENTRY_DSN carregam segredos).
export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => {
      const key = issue.path.map(String).join('.') || '(env)';
      return `${key}: ${issue.message}`;
    });
    throw new Error(`Variáveis de ambiente inválidas: ${lines.join('; ')}`);
  }
  return { ...parsed.data, version: readPackageVersion() };
}
