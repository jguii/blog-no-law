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
import { loadEnv } from '../src/config/env.js';
import { iniciarExternosFalsos, type ExternosFalsos } from './support/externos-falsos.js';

// Caso do tracer (03-06): membro do clã entra e sai com perfil criado. Postgres real como
// `app_api`, Supabase Auth e Discord falsos em porta 0, JWT ES256 assinado no próprio teste.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const BOT_TOKEN = 'bot-token-de-teste';
const PUBLISHABLE_KEY = 'sb_publishable_teste';
const KID = 'sessao-es256-key';
const DISCORD_ID = '777000111222333444';
const DISCORD_ID_FORJADO = '999999999999999999';

describe('POST /me/sessao e GET /me (tracer)', () => {
  let app: NestExpressApplication;
  let falsos: ExternosFalsos;
  let privateKey: CryptoKey;
  let dono: pg.Client;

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

  beforeAll(async () => {
    falsos = await iniciarExternosFalsos(GUILD_ID);
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };

    dono = new pg.Client({ connectionString: inject('adminDbUrl') });
    await dono.connect();

    const env = loadEnv({
      GIT_SHA: 'int',
      NODE_ENV: 'test',
      DATABASE_URL: inject('appApiUrl'),
      SUPABASE_URL: falsos.supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      DISCORD_BOT_TOKEN: BOT_TOKEN,
      DISCORD_GUILD_ID: GUILD_ID,
      DISCORD_MEMBER_ROLE_IDS: CARGO_MEMBRO,
      DISCORD_API_BASE: falsos.discordApiBase,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: createLocalJWKSet({ keys: [publicJwk] }) })],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await dono.end();
    await falsos.fechar();
  });

  beforeEach(async () => {
    falsos.limpar();
    // Limpa pela conexão do dono, com os triggers desligados só dentro da transação.
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
  });

  it('membro do clã entra, o perfil é criado e GET /me lê o mesmo estado (D-01, D-02, SEC-01)', async () => {
    const sub = randomUUID();
    const token = await assinar(sub);
    falsos.usuariosSupabase.set(token, {
      tipo: 'ok',
      body: {
        id: sub,
        identities: [{ provider: 'discord', id: DISCORD_ID }],
        // Metadado que o próprio usuário edita: nunca pode valer como identidade.
        user_metadata: { provider_id: DISCORD_ID_FORJADO },
      },
    });
    falsos.membrosDiscord.set(DISCORD_ID, {
      modo: 'ok',
      roles: [CARGO_MEMBRO],
      nick: 'Apelido',
      user: { id: DISCORD_ID, username: 'Fulano_Dev', global_name: 'Fulano' },
    });

    const res = await request(app.getHttpServer())
      .post('/me/sessao')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      membro: true,
      papel: 'none',
      podePublicar: true,
      temPerfilPublico: true,
      primeiroLogin: true,
      conferencia: 'ok',
      perfil: { handle: 'fulano_dev', nome: 'Apelido' },
    });

    const perfis = await dono.query(
      'SELECT discord_id, clan_member, last_checked_at FROM profiles WHERE auth_user_id = $1',
      [sub],
    );
    expect(perfis.rows).toHaveLength(1);
    expect(perfis.rows[0].discord_id).toBe(DISCORD_ID);
    expect(perfis.rows[0].clan_member).toBe(true);
    expect(perfis.rows[0].last_checked_at).not.toBeNull();

    const historico = await dono.query(
      "SELECT kind, to_value, actor_kind FROM role_changes WHERE kind = 'membership'",
    );
    expect(historico.rows).toEqual([
      { kind: 'membership', to_value: 'member', actor_kind: 'discord_sync' },
    ]);

    const me = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      perfil: res.body.perfil,
      papel: res.body.papel,
      membro: res.body.membro,
      podePublicar: res.body.podePublicar,
      temPerfilPublico: res.body.temPerfilPublico,
    });

    expect(falsos.chamadasSupabase[0]?.headers.apikey).toBe(PUBLISHABLE_KEY);
    expect(falsos.chamadasDiscord[0]?.headers.authorization).toBe(`Bot ${BOT_TOKEN}`);
  });
});
