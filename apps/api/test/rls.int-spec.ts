import pg from 'pg';
import { describe, expect, inject, it } from 'vitest';
import { prepareTestDb } from '../scripts/prepare-test-db.mjs';

// SQLSTATE do erro, ou 'sem erro' se a consulta deu certo. Comparar só o código
// mantém a mensagem de falha em uma linha.
async function sqlState(query: Promise<unknown>): Promise<string> {
  try {
    await query;
    return 'sem erro';
  } catch (error) {
    return (error as { code?: string }).code ?? 'sem codigo';
  }
}

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

// Mesma URL do servidor, apontando para o banco de manutenção (para DROP DATABASE).
function maintenanceUrl(adminDbUrl: string): string {
  const url = new URL(adminDbUrl);
  url.pathname = '/postgres';
  return url.toString();
}

// Tabelas do contexto Identidade (fase 3): nascem com RLS, sem acesso para os papéis do Supabase.
const IDENTITY_TABLES = [
  'profiles',
  'profile_handles',
  'discord_roles',
  'role_changes',
  'sync_state',
] as const;

describe('RLS e papéis do banco (SEC-04)', () => {
  describe('tabelas de identidade (SEC-01, AUTH-05, AUTH-06)', () => {
    const cases = ['anon', 'authenticated'].flatMap((role) =>
      IDENTITY_TABLES.map((table) => [role, table] as const),
    );

    it.each(cases)('como %s, SELECT em %s falha com 42501', async (role, table) => {
      const state = await withClient(inject('adminDbUrl'), async (client) => {
        await client.query('BEGIN');
        try {
          await client.query(`SET LOCAL ROLE ${role}`);
          const who = await client.query('SELECT current_user AS name');
          expect(who.rows[0].name).toBe(role);
          return await sqlState(client.query(`SELECT * FROM ${table}`));
        } finally {
          await client.query('ROLLBACK');
        }
      });
      expect(state).toBe('42501');
    });

    it('anon, authenticated e service_role não têm nenhum privilégio nas tabelas de identidade', async () => {
      const result = await withClient(inject('adminDbUrl'), (client) =>
        client.query(
          `SELECT r.role, p.priv, t.tbl
             FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role),
                  unnest($1::text[]) AS t(tbl),
                  unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p(priv)
            WHERE has_table_privilege(r.role, 'public.' || t.tbl, p.priv)`,
          [IDENTITY_TABLES],
        ),
      );
      const granted = result.rows.map((row) => `${row.role} ${row.priv} em ${row.tbl}`);
      expect(granted.join(', ')).toBe('');
    });

    it('como app_api, grava e lê um perfil e uma linha de histórico (rollback ao final)', async () => {
      const found = await withClient(inject('appApiUrl'), async (client) => {
        await client.query('BEGIN');
        try {
          const profile = await client.query(
            `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name)
             VALUES (gen_random_uuid(), '777000111222333444', 'tracer_user', 'Tracer')
             RETURNING id, role, clan_member, publish_blocked`,
          );
          const row = profile.rows[0];
          await client.query(
            `INSERT INTO role_changes (actor_kind, target_profile_id, kind, to_value)
             VALUES ('bootstrap', $1, 'role', 'none')`,
            [row.id],
          );
          const profiles = await client.query('SELECT handle FROM profiles');
          const changes = await client.query('SELECT kind FROM role_changes');
          return {
            defaults: `${row.role}/${row.clan_member}/${row.publish_blocked}`,
            profiles: profiles.rows.map((r) => r.handle).join(','),
            changes: changes.rows.map((r) => r.kind).join(','),
          };
        } finally {
          await client.query('ROLLBACK');
        }
      });
      expect(found).toEqual({
        defaults: 'none/false/false',
        profiles: 'tracer_user',
        changes: 'role',
      });
    });

    it('como app_api, sync_state tem exatamente a linha semente', async () => {
      const total = await withClient(inject('appApiUrl'), async (client) => {
        const result = await client.query('SELECT count(*)::int AS total FROM sync_state');
        return result.rows[0].total;
      });
      expect(total).toBe(1);
    });
  });

  describe('acesso pela Data API (papéis anon e authenticated)', () => {
    it.each(['anon', 'authenticated'])(
      'como %s, SELECT em heartbeat falha com 42501',
      async (role) => {
        const state = await withClient(inject('adminDbUrl'), async (client) => {
          await client.query('BEGIN');
          try {
            await client.query(`SET LOCAL ROLE ${role}`);
            // Sem isto, um SET ROLE negado (também 42501) faria o teste passar sem provar nada.
            const who = await client.query('SELECT current_user AS name');
            expect(who.rows[0].name).toBe(role);
            return await sqlState(client.query('SELECT * FROM heartbeat'));
          } finally {
            await client.query('ROLLBACK');
          }
        });
        expect(state).toBe('42501');
      },
    );

    it('anon, authenticated e service_role não têm nenhum privilégio em heartbeat e _prisma_migrations', async () => {
      const result = await withClient(inject('adminDbUrl'), (client) =>
        client.query(
          `SELECT r.role, p.priv, t.tbl
             FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role),
                  unnest(ARRAY['heartbeat', '_prisma_migrations']) AS t(tbl),
                  unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS p(priv)
            WHERE has_table_privilege(r.role, 'public.' || t.tbl, p.priv)`,
        ),
      );
      const granted = result.rows.map((row) => `${row.role} ${row.priv} em ${row.tbl}`);
      expect(granted.join(', ')).toBe('');
    });
  });

  describe('EXECUTE em funções de public (WR-02)', () => {
    it('função nova criada pelo papel das migrations nasce sem EXECUTE para PUBLIC, anon, authenticated e service_role', async () => {
      const found = await withClient(inject('adminDbUrl'), async (client) => {
        // Transação com ROLLBACK: a função de prova nunca fica no banco compartilhado.
        await client.query('BEGIN');
        try {
          await client.query(
            `CREATE FUNCTION public.wr02_probe() RETURNS integer LANGUAGE sql AS 'SELECT 1'`,
          );
          const roles = await client.query(
            `SELECT r.role
               FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r(role)
              WHERE has_function_privilege(r.role, 'public.wr02_probe()', 'EXECUTE')`,
          );
          // `proacl` nulo vale o default do Postgres, que dá EXECUTE a PUBLIC (grantee 0).
          const publicAcl = await client.query(
            `SELECT count(*)::int AS total
               FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) AS a
              WHERE p.oid = 'public.wr02_probe()'::regprocedure
                AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'`,
          );
          const granted = roles.rows.map((row) => String(row.role));
          if (publicAcl.rows[0].total > 0) granted.unshift('PUBLIC');
          return granted;
        } finally {
          await client.query('ROLLBACK');
        }
      });
      expect(found.join(', ')).toBe('');
    });
  });

  describe('RLS em todas as tabelas de public', () => {
    it('toda tabela de public tem RLS ativo (inclusive _prisma_migrations)', async () => {
      const result = await withClient(inject('adminDbUrl'), (client) =>
        client.query(
          `SELECT c.relname, c.relrowsecurity
             FROM pg_class c
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
            ORDER BY c.relname`,
        ),
      );
      const names = result.rows.map((row) => row.relname);
      // Garante que a checagem não é vazia: as duas tabelas conhecidas precisam aparecer.
      expect(names.includes('heartbeat')).toBe(true);
      expect(names.includes('_prisma_migrations')).toBe(true);
      for (const table of result.rows) {
        expect(table.relrowsecurity, `RLS desligado na tabela ${table.relname}`).toBe(true);
      }
    });
  });

  describe('papel app_api', () => {
    it('tem login e nenhum privilégio de administração', async () => {
      const result = await withClient(inject('adminDbUrl'), (client) =>
        client.query(
          `SELECT rolcanlogin, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
             FROM pg_roles WHERE rolname = 'app_api'`,
        ),
      );
      const row = result.rows[0];
      expect(row, 'papel app_api não existe').toBeDefined();
      const flags = `login=${row.rolcanlogin} super=${row.rolsuper} bypassrls=${row.rolbypassrls} createdb=${row.rolcreatedb} createrole=${row.rolcreaterole}`;
      expect(flags).toBe('login=true super=false bypassrls=false createdb=false createrole=false');
    });

    it('não é dono de nenhuma tabela de public', async () => {
      const result = await withClient(inject('adminDbUrl'), (client) =>
        client.query(
          `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner = 'app_api'`,
        ),
      );
      expect(result.rows.map((row) => row.tablename).join(', ')).toBe('');
    });

    it('SELECT em heartbeat devolve id = 1', async () => {
      const ids = await withClient(inject('appApiUrl'), async (client) => {
        const result = await client.query('SELECT id FROM heartbeat');
        return result.rows.map((row) => row.id);
      });
      expect(ids.join(',')).toBe('1');
    });

    it('UPDATE e INSERT em heartbeat falham com 42501', async () => {
      const states = await withClient(inject('appApiUrl'), async (client) => {
        const update = await sqlState(client.query('UPDATE heartbeat SET beat_at = now()'));
        const insert = await sqlState(client.query('INSERT INTO heartbeat DEFAULT VALUES'));
        return `update=${update} insert=${insert}`;
      });
      expect(states).toBe('update=42501 insert=42501');
    });

    it('SELECT em _prisma_migrations falha com 42501', async () => {
      const state = await withClient(inject('appApiUrl'), (client) =>
        sqlState(client.query('SELECT * FROM _prisma_migrations')),
      );
      expect(state).toBe('42501');
    });
  });

  describe('preparo do banco de teste', () => {
    it('prepareTestDb duas vezes no mesmo cluster (app_api já existe) termina sem erro', async () => {
      const dbName = 'blog_test_idem';
      const adminDbUrl = inject('adminDbUrl');
      const adminUrl = maintenanceUrl(adminDbUrl);
      try {
        await prepareTestDb({ adminUrl, dbName });
        const second = await prepareTestDb({ adminUrl, dbName });
        // O banco refeito continua com a baseline aplicada: o app_api lê o heartbeat.
        const ids = await withClient(second.appApiUrl, async (client) => {
          const result = await client.query('SELECT id FROM heartbeat');
          return result.rows.map((row) => row.id);
        });
        expect(ids.join(',')).toBe('1');
      } finally {
        await withClient(adminUrl, (client) =>
          client.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`),
        );
      }
    });
  });
});
