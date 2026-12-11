import { createHash, randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { fecharBanco, perfilPorDiscordId, resetIdentidade, tornarAdmin } from './support/db';
import { novoUsuario, proximoLogin, registrarUsuario, resetDiscordFalso } from './support/discord';
import { Pool } from 'pg';

// Prova do harness de auth (D-29, 03-03): GoTrue real + Discord falso + proxy /auth/v1.
// Roda com `workers: 1` porque o falso e o banco de identidade são compartilhados.

const DB_URL =
  process.env.E2E_ADMIN_DATABASE_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54329/blog_e2e';

test.afterAll(async () => {
  await fecharBanco();
});

test('o navegador completa o OAuth falso até o callback do site', async ({ page }) => {
  await resetDiscordFalso();
  const usuario = novoUsuario();
  await registrarUsuario(usuario);
  await proximoLogin(usuario.id);

  const callback = page.waitForRequest((request) =>
    request.url().startsWith('http://127.0.0.1:3200/auth/callback?code='),
  );
  // Sem `code_challenge` o GoTrue usa o fluxo implícito (tokens no fragmento); o PKCE devolve `?code=`.
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  // O site ainda pode responder 404 nessa rota; só importa a requisição ter saído com o `code`.
  await page
    .goto(
      'http://127.0.0.1:54321/auth/v1/authorize?provider=discord' +
        '&redirect_to=http://127.0.0.1:3200/auth/callback' +
        `&code_challenge=${challenge}&code_challenge_method=s256`,
    )
    .catch(() => undefined);
  const requisicao = await callback;
  expect(new URL(requisicao.url()).searchParams.get('code')).toBeTruthy();
});

test('resetIdentidade zera as tabelas de identidade e devolve os triggers', async () => {
  const pool = new Pool({ connectionString: DB_URL, max: 1 });
  try {
    const usuario = novoUsuario();
    await pool.query(
      `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role)
       VALUES (gen_random_uuid(), $1, $2, 'Admin do Teste', 'admin')`,
      [usuario.id, usuario.username],
    );
    await pool.query(
      `INSERT INTO role_changes (actor_kind, target_profile_id, kind, from_value, to_value)
       SELECT 'bootstrap', id, 'role', 'none', 'admin' FROM profiles WHERE discord_id = $1`,
      [usuario.id],
    );
    expect((await perfilPorDiscordId(usuario.id))?.role).toBe('admin');

    await resetIdentidade();

    for (const tabela of ['profiles', 'profile_handles', 'discord_roles', 'role_changes']) {
      const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${tabela}`);
      expect(rows[0].n, `${tabela} deveria estar vazia`).toBe(0);
    }
    const sync = await pool.query(
      `SELECT last_full_sync_at, last_full_sync_started_at, last_full_sync_ended_at, last_roles_sync_at
         FROM sync_state WHERE id = 1`,
    );
    expect(sync.rows).toHaveLength(1);
    expect(Object.values(sync.rows[0]).every((valor) => valor === null)).toBe(true);

    // Triggers de volta: rebaixar o último admin precisa falhar de novo.
    const outro = novoUsuario();
    await tornarAdmin(outro.id);
    await expect(
      pool.query(`UPDATE profiles SET role = 'none' WHERE discord_id = $1`, [outro.id]),
    ).rejects.toThrow(/ultimo_admin/);
  } finally {
    await pool.end();
    await resetIdentidade();
  }
});
