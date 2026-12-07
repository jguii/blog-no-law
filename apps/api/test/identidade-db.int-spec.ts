import { PAPEIS } from '@blog/shared/auth';
import { HANDLE_PATTERN } from '@blog/shared/perfil';
import pg from 'pg';
import { afterAll, describe, expect, inject, it } from 'vitest';

// Invariantes do contexto Identidade garantidas pelo próprio Postgres (D-10, D-11, T-03-06..08).
// Os casos de uma conexão só rodam dentro de uma transação com ROLLBACK, então não deixam estado.
// Só a corrida do último admin precisa de dados confirmados (duas conexões enxergando um ao outro)
// e limpa o que criou.

interface ErroSql {
  code: string;
  message: string;
}

const SEM_ERRO = null;

async function conectar(url: string): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  return client;
}

// Roda uma transação e sempre termina com ROLLBACK.
async function transacao<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = await conectar(url);
  try {
    await client.query('BEGIN');
    try {
      return await run(client);
    } finally {
      await client.query('ROLLBACK');
    }
  } finally {
    await client.end();
  }
}

// Executa uma instrução dentro de um SAVEPOINT: o erro não aborta a transação inteira.
async function tentar(
  client: pg.Client,
  sql: string,
  values: unknown[] = [],
): Promise<ErroSql | typeof SEM_ERRO> {
  await client.query('SAVEPOINT tentar');
  try {
    await client.query(sql, values);
    await client.query('RELEASE SAVEPOINT tentar');
    return SEM_ERRO;
  } catch (error) {
    await client.query('ROLLBACK TO SAVEPOINT tentar');
    const { code, message } = error as { code?: string; message?: string };
    return { code: code ?? 'sem codigo', message: message ?? '' };
  }
}

// Mesmo que `tentar`, mas para uma promessa já em andamento (a corrida usa conexões sem savepoint).
async function capturar(query: Promise<unknown>): Promise<ErroSql | typeof SEM_ERRO> {
  try {
    await query;
    return SEM_ERRO;
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string };
    return { code: code ?? 'sem codigo', message: message ?? '' };
  }
}

let contador = 0;
function discordIdNovo(): string {
  contador += 1;
  return `9${String(contador).padStart(17, '0')}`;
}

async function inserirPerfil(
  client: pg.Client,
  { handle, role = 'none' }: { handle: string; role?: string },
): Promise<string> {
  const result = await client.query(
    `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role)
     VALUES (gen_random_uuid(), $1, $2, $3, $4)
     RETURNING id`,
    [discordIdNovo(), handle, handle, role],
  );
  return result.rows[0].id as string;
}

async function contarAdmins(client: pg.Client): Promise<number> {
  const result = await client.query(
    `SELECT count(*)::int AS total FROM profiles WHERE role = 'admin'`,
  );
  return result.rows[0].total as number;
}

describe('invariantes de identidade no Postgres real', () => {
  describe('último admin (D-10, AUTH-05)', () => {
    const criadosNaCorrida: string[] = [];

    afterAll(async () => {
      if (criadosNaCorrida.length === 0) return;
      // O último admin não pode ser apagado, nem o histórico alterado: o dono desliga os triggers
      // de usuário só dentro desta transação e os religa antes do COMMIT.
      const admin = await conectar(inject('adminDbUrl'));
      try {
        await admin.query('BEGIN');
        await admin.query('ALTER TABLE profiles DISABLE TRIGGER USER');
        await admin.query('ALTER TABLE role_changes DISABLE TRIGGER USER');
        await admin.query(
          'DELETE FROM role_changes WHERE target_profile_id = ANY($1) OR actor_profile_id = ANY($1)',
          [criadosNaCorrida],
        );
        await admin.query('DELETE FROM profiles WHERE id = ANY($1)', [criadosNaCorrida]);
        await admin.query('ALTER TABLE role_changes ENABLE TRIGGER USER');
        await admin.query('ALTER TABLE profiles ENABLE TRIGGER USER');
        await admin.query('COMMIT');
      } catch (error) {
        await admin.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        await admin.end();
      }
    });

    it('com um único admin, rebaixá-lo como app_api falha com 23514 ultimo_admin', async () => {
      const erro = await transacao(inject('appApiUrl'), async (client) => {
        const id = await inserirPerfil(client, { handle: 'unico_admin', role: 'admin' });
        return tentar(client, `UPDATE profiles SET role = 'moderator' WHERE id = $1`, [id]);
      });
      expect(erro?.code).toBe('23514');
      expect(erro?.message).toBe('ultimo_admin');
    });

    it('com dois admins, rebaixar um funciona e o outro continua admin', async () => {
      const resultado = await transacao(inject('appApiUrl'), async (client) => {
        const a = await inserirPerfil(client, { handle: 'admin_a', role: 'admin' });
        await inserirPerfil(client, { handle: 'admin_b', role: 'admin' });
        const erro = await tentar(client, `UPDATE profiles SET role = 'moderator' WHERE id = $1`, [
          a,
        ]);
        return { erro, admins: await contarAdmins(client) };
      });
      expect(resultado).toEqual({ erro: SEM_ERRO, admins: 1 });
    });

    it('apagar o último admin como dono (postgres) também falha com ultimo_admin', async () => {
      const erro = await transacao(inject('adminDbUrl'), async (client) => {
        const id = await inserirPerfil(client, { handle: 'admin_apagar', role: 'admin' });
        return tentar(client, 'DELETE FROM profiles WHERE id = $1', [id]);
      });
      expect(erro?.message).toBe('ultimo_admin');
    });

    it('corrida: duas transações rebaixando os dois últimos admins terminam com um admin e uma falha ultimo_admin', async () => {
      const dono = await conectar(inject('adminDbUrl'));
      // Duas conexões distintas: é o que faz as transações realmente concorrerem.
      const primeira = new pg.Client({ connectionString: inject('appApiUrl') });
      const segunda = new pg.Client({ connectionString: inject('appApiUrl') });
      await Promise.all([primeira.connect(), segunda.connect()]);
      try {
        const a = await inserirPerfil(dono, { handle: 'corrida_a', role: 'admin' });
        const b = await inserirPerfil(dono, { handle: 'corrida_b', role: 'admin' });
        criadosNaCorrida.push(a, b);

        // A primeira rebaixa A e segura o lock até o COMMIT.
        await primeira.query('BEGIN');
        await primeira.query(`UPDATE profiles SET role = 'moderator' WHERE id = $1`, [a]);

        // A segunda tenta rebaixar B e fica esperando o lock do último admin.
        await segunda.query('BEGIN');
        const rebaixarB = capturar(
          segunda.query(`UPDATE profiles SET role = 'moderator' WHERE id = $1`, [b]),
        );

        // Só confirma a primeira depois de a segunda estar de fato esperando o lock.
        let esperando = 0;
        for (let tentativa = 0; tentativa < 100 && esperando === 0; tentativa += 1) {
          const locks = await dono.query(
            `SELECT count(*)::int AS total FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`,
          );
          esperando = locks.rows[0].total as number;
          if (esperando === 0) await new Promise((resolve) => setTimeout(resolve, 100));
        }
        expect(esperando, 'a segunda transação não chegou a esperar o lock').toBe(1);

        await primeira.query('COMMIT');
        const erroSegunda = await rebaixarB;
        await segunda.query('ROLLBACK');

        expect(erroSegunda?.code).toBe('23514');
        expect(erroSegunda?.message).toBe('ultimo_admin');
        const restantes = await dono.query(
          `SELECT handle FROM profiles WHERE role = 'admin' AND id = ANY($1)`,
          [[a, b]],
        );
        expect(restantes.rows.map((row) => row.handle)).toEqual(['corrida_b']);
        expect(await contarAdmins(dono)).toBe(1);
      } finally {
        await primeira.query('ROLLBACK').catch(() => {});
        await segunda.query('ROLLBACK').catch(() => {});
        await Promise.all([primeira.end(), segunda.end(), dono.end()]);
      }
    });
  });

  describe('histórico só de inserção (D-11, T-03-06)', () => {
    it('app_api não tem UPDATE, DELETE nem TRUNCATE em role_changes (42501)', async () => {
      const estados = await transacao(inject('appApiUrl'), async (client) => {
        const alvo = await inserirPerfil(client, { handle: 'hist_app_api' });
        await client.query(
          `INSERT INTO role_changes (actor_kind, target_profile_id, kind, to_value)
           VALUES ('bootstrap', $1, 'role', 'none')`,
          [alvo],
        );
        return {
          update: (await tentar(client, `UPDATE role_changes SET to_value = 'admin'`))?.code,
          delete: (await tentar(client, 'DELETE FROM role_changes'))?.code,
          truncate: (await tentar(client, 'TRUNCATE role_changes'))?.code,
        };
      });
      expect(estados).toEqual({ update: '42501', delete: '42501', truncate: '42501' });
    });

    it('até o dono (postgres) recebe role_changes_somente_insercao em UPDATE, DELETE e TRUNCATE', async () => {
      const mensagens = await transacao(inject('adminDbUrl'), async (client) => {
        const alvo = await inserirPerfil(client, { handle: 'hist_dono' });
        await client.query(
          `INSERT INTO role_changes (actor_kind, target_profile_id, kind, to_value)
           VALUES ('bootstrap', $1, 'role', 'none')`,
          [alvo],
        );
        return {
          update: (await tentar(client, `UPDATE role_changes SET to_value = 'admin'`))?.message,
          delete: (await tentar(client, 'DELETE FROM role_changes'))?.message,
          truncate: (await tentar(client, 'TRUNCATE role_changes'))?.message,
        };
      });
      expect(mensagens).toEqual({
        update: 'role_changes_somente_insercao',
        delete: 'role_changes_somente_insercao',
        truncate: 'role_changes_somente_insercao',
      });
    });

    it('o verificador de privilégios do banco confirma: app_api só tem SELECT e INSERT em role_changes', async () => {
      const client = await conectar(inject('adminDbUrl'));
      try {
        const result = await client.query(
          `SELECT p.priv
             FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p(priv)
            WHERE has_table_privilege('app_api', 'public.role_changes', p.priv)`,
        );
        expect(result.rows.map((row) => row.priv)).toEqual(['SELECT', 'INSERT']);
      } finally {
        await client.end();
      }
    });
  });

  describe('identidade imutável e dados mínimos (D-27, T-03-08)', () => {
    it('app_api não atualiza discord_id nem auth_user_id (42501), mas atualiza display_name', async () => {
      const resultado = await transacao(inject('appApiUrl'), async (client) => {
        await inserirPerfil(client, { handle: 'imutavel' });
        return {
          discordId: (await tentar(client, `UPDATE profiles SET discord_id = '999999999999999999'`))
            ?.code,
          authUserId: (await tentar(client, 'UPDATE profiles SET auth_user_id = gen_random_uuid()'))
            ?.code,
          displayName: await tentar(client, `UPDATE profiles SET display_name = 'Outro nome'`),
        };
      });
      expect(resultado).toEqual({ discordId: '42501', authUserId: '42501', displayName: SEM_ERRO });
    });

    it('nenhuma tabela de identidade tem coluna de e-mail', async () => {
      const client = await conectar(inject('adminDbUrl'));
      try {
        const result = await client.query(
          `SELECT table_name, column_name FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = ANY($1)
              AND column_name ILIKE '%mail%'`,
          [['profiles', 'profile_handles', 'discord_roles', 'role_changes', 'sync_state']],
        );
        expect(result.rows).toEqual([]);
      } finally {
        await client.end();
      }
    });

    it('perfil novo nasce sem bloqueio e cargo novo nasce com o selo oculto (D-08, D-15)', async () => {
      const resultado = await transacao(inject('appApiUrl'), async (client) => {
        const perfil = await client.query(
          `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name)
           VALUES (gen_random_uuid(), $1, 'padroes', 'Padroes')
           RETURNING role, clan_member, publish_blocked, discord_role_ids`,
          [discordIdNovo()],
        );
        const cargo = await client.query(
          `INSERT INTO discord_roles (id, name, position) VALUES ($1, 'Cargo novo', 1)
           RETURNING show_badge, managed, color_primary`,
          [discordIdNovo()],
        );
        return { perfil: perfil.rows[0], cargo: cargo.rows[0] };
      });
      expect(resultado).toEqual({
        perfil: { role: 'none', clan_member: false, publish_blocked: false, discord_role_ids: [] },
        cargo: { show_badge: false, managed: false, color_primary: 0 },
      });
    });
  });

  describe('CHECKs de formato', () => {
    it.each([
      ['discord_id fora do formato snowflake', `discord_id = 'abc'`],
      ['handle com maiúscula', `handle = 'Zeca'`],
      ['handle curto demais', `handle = 'a'`],
      ['handle longo demais', `handle = '${'a'.repeat(33)}'`],
      ['role fora de none|moderator|admin', `role = 'member'`],
    ])('profiles recusa %s com 23514', async (_nome, alteracao) => {
      const erro = await transacao(inject('adminDbUrl'), async (client) => {
        const id = await inserirPerfil(client, { handle: 'check_base' });
        return tentar(client, `UPDATE profiles SET ${alteracao} WHERE id = $1`, [id]);
      });
      expect(erro?.code).toBe('23514');
    });

    it('role_changes com actor_kind admin sem actor_profile_id é recusado com 23514', async () => {
      const erro = await transacao(inject('adminDbUrl'), async (client) => {
        const alvo = await inserirPerfil(client, { handle: 'check_historico' });
        return tentar(
          client,
          `INSERT INTO role_changes (actor_kind, target_profile_id, kind, to_value)
           VALUES ('admin', $1, 'role', 'moderator')`,
          [alvo],
        );
      });
      expect(erro?.code).toBe('23514');
    });

    it('sync_state só aceita a linha id = 1, que existe com as quatro marcas nulas', async () => {
      const resultado = await transacao(inject('adminDbUrl'), async (client) => {
        const erro = await tentar(client, 'INSERT INTO sync_state (id) VALUES (2)');
        const linha = await client.query('SELECT * FROM sync_state');
        return { erro: erro?.code, linhas: linha.rows };
      });
      expect(resultado).toEqual({
        erro: '23514',
        linhas: [
          {
            id: 1,
            last_full_sync_at: null,
            last_full_sync_started_at: null,
            last_full_sync_ended_at: null,
            last_roles_sync_at: null,
          },
        ],
      });
    });
  });

  describe('contrato compartilhado preso aos CHECKs (SDD)', () => {
    async function definicao(constraint: string): Promise<string> {
      const client = await conectar(inject('adminDbUrl'));
      try {
        const result = await client.query(
          `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
            WHERE conrelid = 'public.profiles'::regclass AND conname = $1`,
          [constraint],
        );
        return result.rows[0]?.def as string;
      } finally {
        await client.end();
      }
    }

    it('o CHECK do handle contém o HANDLE_PATTERN de @blog/shared/perfil', async () => {
      expect(await definicao('profiles_handle_check')).toContain(HANDLE_PATTERN);
    });

    it('o CHECK do role contém exatamente os valores de PAPEIS de @blog/shared/auth', async () => {
      const def = await definicao('profiles_role_check');
      for (const papel of PAPEIS) expect(def).toContain(`'${papel}'`);
      expect(def.match(/'[a-z_]+'::text/g)).toHaveLength(PAPEIS.length);
    });
  });
});
