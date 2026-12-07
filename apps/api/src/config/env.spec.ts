import { readFileSync } from 'node:fs';
import { loadEnv } from './env.js';

const packageVersion = (
  JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

function errorOf(source: Record<string, string>): Error | undefined {
  try {
    loadEnv(source);
  } catch (error) {
    return error as Error;
  }
  return undefined;
}

describe('loadEnv', () => {
  it('devolve os defaults quando o ambiente está vazio', () => {
    const env = loadEnv({});

    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.GIT_SHA).toBe('dev');
    expect(env.TRUST_PROXY_HOPS).toBe(1);
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.DEBUG_ROUTES_ENABLED).toBe(false);
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.version).toBe(packageVersion);
  });

  it('trata string vazia como ausente em todas as chaves com default (WR-01)', () => {
    const env = loadEnv({
      PORT: '',
      NODE_ENV: '',
      GIT_SHA: '',
      TRUST_PROXY_HOPS: '',
      CORS_ORIGINS: '',
      LOG_LEVEL: '',
      DEBUG_ROUTES_ENABLED: '',
      DATABASE_URL: '',
      SENTRY_DSN: '',
      SENTRY_ENVIRONMENT: '',
    });

    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.GIT_SHA).toBe('dev');
    expect(env.TRUST_PROXY_HOPS).toBe(1);
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.DEBUG_ROUTES_ENABLED).toBe(false);
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.SENTRY_DSN).toBeUndefined();
    expect(env.SENTRY_ENVIRONMENT).toBeUndefined();
  });

  it('não transforma TRUST_PROXY_HOPS vazio em 0 (desligaria o trust proxy em silêncio)', () => {
    expect(loadEnv({ TRUST_PROXY_HOPS: '' }).TRUST_PROXY_HOPS).toBe(1);
    expect(loadEnv({ TRUST_PROXY_HOPS: '0' }).TRUST_PROXY_HOPS).toBe(0);
  });

  it('trata TRUST_PROXY_HOPS só com espaço ou quebra de linha como vazio (WR-01 da re-revisão)', () => {
    expect(loadEnv({ TRUST_PROXY_HOPS: ' ' }).TRUST_PROXY_HOPS).toBe(1);
    expect(loadEnv({ TRUST_PROXY_HOPS: '\n' }).TRUST_PROXY_HOPS).toBe(1);
    expect(loadEnv({ TRUST_PROXY_HOPS: ' 2\n' }).TRUST_PROXY_HOPS).toBe(2);
  });

  it('rejeita TRUST_PROXY_HOPS que não seja inteiro decimal puro (0x2, 1.5, 1e0)', () => {
    expect(() => loadEnv({ TRUST_PROXY_HOPS: '0x2' })).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadEnv({ TRUST_PROXY_HOPS: '1.5' })).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadEnv({ TRUST_PROXY_HOPS: '1e0' })).toThrow(/TRUST_PROXY_HOPS/);
  });

  it('aceita TRUST_PROXY_HOPS de 0 a 3 e rejeita 9', () => {
    for (const hops of [0, 1, 2, 3]) {
      expect(loadEnv({ TRUST_PROXY_HOPS: String(hops) }).TRUST_PROXY_HOPS).toBe(hops);
    }
    expect(() => loadEnv({ TRUST_PROXY_HOPS: '9' })).toThrow(/TRUST_PROXY_HOPS/);
  });

  it('converte PORT para número', () => {
    expect(loadEnv({ PORT: '10000' }).PORT).toBe(10000);
  });

  it('interpreta DEBUG_ROUTES_ENABLED como booleano de verdade, sem coerção ingênua', () => {
    expect(loadEnv({ DEBUG_ROUTES_ENABLED: 'false' }).DEBUG_ROUTES_ENABLED).toBe(false);
    expect(loadEnv({ DEBUG_ROUTES_ENABLED: 'true' }).DEBUG_ROUTES_ENABLED).toBe(true);
  });

  it('separa CORS_ORIGINS por vírgula em uma lista de origins', () => {
    const env = loadEnv({ CORS_ORIGINS: 'https://a.vercel.app,https://b.vercel.app' });

    expect(env.CORS_ORIGINS.join(' ')).toBe('https://a.vercel.app https://b.vercel.app');
  });

  it('rejeita item de CORS_ORIGINS que não seja origin (caminho ou barra final)', () => {
    expect(() => loadEnv({ CORS_ORIGINS: 'https://a.vercel.app/' })).toThrow(/CORS_ORIGINS/);
    expect(() => loadEnv({ CORS_ORIGINS: 'https://a.vercel.app/blog' })).toThrow(/CORS_ORIGINS/);
  });

  it('rejeita TRUST_PROXY_HOPS fora da faixa 0 a 3', () => {
    expect(() => loadEnv({ TRUST_PROXY_HOPS: '9' })).toThrow(/TRUST_PROXY_HOPS/);
  });

  it('falha citando só o nome da chave e nunca o valor (T-01-03)', () => {
    const error = errorOf({ DATABASE_URL: 'mysql://user:s3cr3t@h/db' });

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toContain('DATABASE_URL');
    expect(error?.message).not.toContain('s3cr3t');
  });

  it('exige DATABASE_URL em produção', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL/);
  });

  describe('variáveis do login com Discord (D-01, D-09)', () => {
    const ID_A = '111111111111111111';
    const ID_B = '222222222222222222';

    it('separa DISCORD_MEMBER_ROLE_IDS por vírgula e apara o espaço de cada ID', () => {
      const env = loadEnv({ DISCORD_MEMBER_ROLE_IDS: ` ${ID_A} , ${ID_B} ` });

      expect(env.DISCORD_MEMBER_ROLE_IDS).toEqual([ID_A, ID_B]);
    });

    it('separa BOOTSTRAP_ADMIN_DISCORD_IDS por vírgula e apara o espaço de cada ID', () => {
      const env = loadEnv({ BOOTSTRAP_ADMIN_DISCORD_IDS: ` ${ID_A} ,${ID_B}` });

      expect(env.BOOTSTRAP_ADMIN_DISCORD_IDS).toEqual([ID_A, ID_B]);
    });

    it('trata as listas vazias ou ausentes como lista vazia', () => {
      expect(loadEnv({}).DISCORD_MEMBER_ROLE_IDS).toEqual([]);
      expect(loadEnv({ DISCORD_MEMBER_ROLE_IDS: '' }).DISCORD_MEMBER_ROLE_IDS).toEqual([]);
      expect(loadEnv({}).BOOTSTRAP_ADMIN_DISCORD_IDS).toEqual([]);
      expect(loadEnv({ BOOTSTRAP_ADMIN_DISCORD_IDS: '' }).BOOTSTRAP_ADMIN_DISCORD_IDS).toEqual([]);
    });

    it('rejeita item que não seja snowflake, citando a chave e nunca o valor', () => {
      const letras = errorOf({ DISCORD_MEMBER_ROLE_IDS: 'abc' });
      const curto = errorOf({ BOOTSTRAP_ADMIN_DISCORD_IDS: '123' });

      expect(letras?.message).toContain('DISCORD_MEMBER_ROLE_IDS');
      expect(letras?.message).not.toContain('abc');
      expect(curto?.message).toContain('BOOTSTRAP_ADMIN_DISCORD_IDS');
      expect(curto?.message).not.toContain('123');
    });

    it('usa https://discord.com/api como DISCORD_API_BASE quando ausente ou vazia', () => {
      expect(loadEnv({}).DISCORD_API_BASE).toBe('https://discord.com/api');
      expect(loadEnv({ DISCORD_API_BASE: '' }).DISCORD_API_BASE).toBe('https://discord.com/api');
    });

    it('liga DISCORD_SYNC_ENABLED por padrão e entende false de verdade', () => {
      expect(loadEnv({}).DISCORD_SYNC_ENABLED).toBe(true);
      expect(loadEnv({ DISCORD_SYNC_ENABLED: '' }).DISCORD_SYNC_ENABLED).toBe(true);
      expect(loadEnv({ DISCORD_SYNC_ENABLED: 'false' }).DISCORD_SYNC_ENABLED).toBe(false);
    });

    it('deixa SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DISCORD_BOT_TOKEN e DISCORD_GUILD_ID ausentes por padrão', () => {
      const env = loadEnv({});

      expect(env.SUPABASE_URL).toBeUndefined();
      expect(env.SUPABASE_PUBLISHABLE_KEY).toBeUndefined();
      expect(env.DISCORD_BOT_TOKEN).toBeUndefined();
      expect(env.DISCORD_GUILD_ID).toBeUndefined();
    });

    it('rejeita SUPABASE_URL com barra final e DISCORD_GUILD_ID fora do formato snowflake', () => {
      expect(() => loadEnv({ SUPABASE_URL: 'https://ref.supabase.co/' })).toThrow(/SUPABASE_URL/);
      expect(() => loadEnv({ DISCORD_GUILD_ID: 'guilda' })).toThrow(/DISCORD_GUILD_ID/);
    });
  });

  describe('produção exige a configuração de auth e do bot (D-01, D-09, T-03-56)', () => {
    const PROD_COMPLETA: Record<string, string> = {
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://app_api.ref:pw-secreta@pooler.example.com:5432/postgres',
      SUPABASE_URL: 'https://ref.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_valor-secreto',
      DISCORD_BOT_TOKEN: 'bot-token-secreto',
      DISCORD_GUILD_ID: '111111111111111111',
      DISCORD_MEMBER_ROLE_IDS: '222222222222222222',
    };

    function semChave(chave: string): Record<string, string> {
      const { [chave]: _removida, ...resto } = PROD_COMPLETA;
      return resto;
    }

    it('aceita produção com tudo configurado e sem BOOTSTRAP_ADMIN_DISCORD_IDS', () => {
      const env = loadEnv(PROD_COMPLETA);

      expect(env.SUPABASE_URL).toBe('https://ref.supabase.co');
      expect(env.BOOTSTRAP_ADMIN_DISCORD_IDS).toEqual([]);
    });

    it.each([
      'SUPABASE_URL',
      'SUPABASE_PUBLISHABLE_KEY',
      'DISCORD_BOT_TOKEN',
      'DISCORD_GUILD_ID',
      'DISCORD_MEMBER_ROLE_IDS',
    ])('derruba o boot sem %s, citando a chave e nunca um valor', (chave) => {
      const error = errorOf(semChave(chave));

      expect(error).toBeInstanceOf(Error);
      expect(error?.message).toContain(chave);
      expect(error?.message).toContain('obrigatória quando NODE_ENV=production');
      for (const [nome, valor] of Object.entries(PROD_COMPLETA)) {
        if (nome !== 'NODE_ENV') {
          expect(error?.message).not.toContain(valor);
        }
      }
    });

    it('trata DISCORD_MEMBER_ROLE_IDS vazio como ausente em produção', () => {
      const error = errorOf({ ...PROD_COMPLETA, DISCORD_MEMBER_ROLE_IDS: '' });

      expect(error?.message).toContain('DISCORD_MEMBER_ROLE_IDS');
    });

    it('rejeita SUPABASE_URL http: em produção sem ecoar o valor', () => {
      const error = errorOf({ ...PROD_COMPLETA, SUPABASE_URL: 'http://ref.supabase.co' });

      expect(error?.message).toContain('SUPABASE_URL');
      expect(error?.message).not.toContain('ref.supabase.co');
    });

    it('fora de produção continua permitindo faltar tudo isso (testes e smoke degradado)', () => {
      expect(() => loadEnv({ NODE_ENV: 'test' })).not.toThrow();
      expect(() =>
        loadEnv({ NODE_ENV: 'test', SUPABASE_URL: 'http://127.0.0.1:54321' }),
      ).not.toThrow();
    });
  });

  it('aceita produção com DATABASE_URL postgres', () => {
    const env = loadEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://app_api.ref:pw@pooler.example.com:5432/postgres',
      SUPABASE_URL: 'https://ref.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
      DISCORD_BOT_TOKEN: 'bot-token',
      DISCORD_GUILD_ID: '111111111111111111',
      DISCORD_MEMBER_ROLE_IDS: '222222222222222222',
    });

    expect(env.NODE_ENV).toBe('production');
    expect(env.DATABASE_URL).toContain('postgresql://');
  });
});
