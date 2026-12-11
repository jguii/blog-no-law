import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWK,
} from 'jose';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { loadEnv, type AppEnv } from '../src/config/env.js';
import { iniciarExternosFalsos, type ExternosFalsos } from './support/externos-falsos.js';

// Painel de papéis (03-07): Postgres real como `app_api`, Supabase e Discord falsos, JWT ES256
// assinado no próprio teste. Cenários em docs/bdd/papeis.feature.md.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const KID = 'papeis-es256-key';
const BOOT_A = '555000000000000001';
const BOOT_B = '555000000000000002';
const MEMBRO_ID = '777000111222333444';

describe('painel de papéis (tracer)', () => {
  let app: NestExpressApplication;
  let falsos: ExternosFalsos;
  let privateKey: CryptoKey;
  let dono: pg.Client;

  const envBase = (): AppEnv =>
    loadEnv({
      GIT_SHA: 'int',
      NODE_ENV: 'test',
      DATABASE_URL: inject('appApiUrl'),
      SUPABASE_URL: falsos.supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_teste',
      DISCORD_BOT_TOKEN: 'bot-token-de-teste',
      DISCORD_GUILD_ID: GUILD_ID,
      DISCORD_MEMBER_ROLE_IDS: CARGO_MEMBRO,
      BOOTSTRAP_ADMIN_DISCORD_IDS: `${BOOT_A},${BOOT_B}`,
      DISCORD_API_BASE: falsos.discordApiBase,
    });

  async function assinar(sub: string): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setIssuer(`${falsos.supabaseUrl}/auth/v1`)
      .setAudience('authenticated')
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  }

  // Entra pelo fluxo real (POST /me/sessao) e devolve token e id do perfil.
  async function entrarComo(
    discordId: string,
    { membro = false, username = `u${discordId.slice(-4)}` } = {},
  ): Promise<{ token: string; id: string; sub: string }> {
    const sub = randomUUID();
    const token = await assinar(sub);
    falsos.usuariosSupabase.set(token, {
      tipo: 'ok',
      body: { id: sub, identities: [{ provider: 'discord', id: discordId }] },
    });
    falsos.membrosDiscord.set(discordId, {
      modo: 'ok',
      roles: membro ? [CARGO_MEMBRO] : ['444444444444444444'],
      user: { id: discordId, username, global_name: null },
    });
    const res = await request(app.getHttpServer())
      .post('/me/sessao')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const linha = await dono.query('SELECT id FROM profiles WHERE discord_id = $1', [discordId]);
    return { token, id: linha.rows[0].id as string, sub };
  }

  const mudarPapel = (token: string, id: string, papel: string) =>
    request(app.getHttpServer())
      .post(`/admin/pessoas/${id}/papel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ papel });

  const historico = async (kind: string) =>
    (
      await dono.query(
        `SELECT actor_kind, actor_profile_id, from_value, to_value
           FROM role_changes WHERE kind = $1 AND actor_kind = 'admin' ORDER BY occurred_at`,
        [kind],
      )
    ).rows;

  beforeAll(async () => {
    falsos = await iniciarExternosFalsos(GUILD_ID);
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };

    dono = new pg.Client({ connectionString: inject('adminDbUrl') });
    await dono.connect();

    const env = envBase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: createLocalJWKSet({ keys: [publicJwk] }) })],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  });

  afterAll(async () => {
    // Não deixa perfis para os outros arquivos de integração (mesmo banco).
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
    await app.close();
    await dono.end();
    await falsos.fechar();
  });

  beforeEach(async () => {
    falsos.limpar();
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
  });

  it('admin torna um membro moderador, com histórico; moderador recebe 403 (D-05, D-07, D-11, D-13, D-14)', async () => {
    const admin = await entrarComo(BOOT_A, { username: 'chefe' });
    const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });

    const res = await mudarPapel(admin.token, membro.id, 'moderator');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      pessoa: { id: membro.id, handle: 'fulano', papel: 'moderator', membro: true },
      rebaixouASiMesmo: false,
    });
    expect(await historico('role')).toEqual([
      {
        actor_kind: 'admin',
        actor_profile_id: admin.id,
        from_value: 'none',
        to_value: 'moderator',
      },
    ]);

    // O token do novo moderador continua válido, mas o painel é só de admin.
    const moderador = await request(app.getHttpServer())
      .get('/admin/pessoas')
      .set('Authorization', `Bearer ${membro.token}`);
    expect(moderador.status).toBe(403);
    const semToken = await request(app.getHttpServer()).get('/admin/pessoas');
    expect(semToken.status).toBe(401);

    const lista = await request(app.getHttpServer())
      .get('/admin/pessoas')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(lista.status).toBe(200);
    expect(lista.body.itens.map((p: { papel: string }) => p.papel)).toEqual(['admin', 'moderator']);
    expect(lista.body).toMatchObject({ total: 2, totalFiltrado: 2, pagina: 1, paginas: 1 });
  });
});
