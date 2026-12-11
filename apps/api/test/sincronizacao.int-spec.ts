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

// Sincronização com o Discord (03-08): Postgres real como `app_api`, Supabase e Discord falsos.
// Cenários em docs/bdd/sincronizacao.feature.md.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const CARGO_OUTRO = '444444444444444444';
const KID = 'sync-es256-key';
const ADMIN_ID = '555000000000000001';
const MEMBRO_ID = '777000111222333444';

describe('sincronização com o Discord', () => {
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
      BOOTSTRAP_ADMIN_DISCORD_IDS: ADMIN_ID,
      DISCORD_API_BASE: falsos.discordApiBase,
      DISCORD_SYNC_ENABLED: 'false',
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
      roles: membro ? [CARGO_MEMBRO] : [CARGO_OUTRO],
      user: { id: discordId, username, global_name: null },
    });
    const res = await request(app.getHttpServer())
      .post('/me/sessao')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const linha = await dono.query('SELECT id FROM profiles WHERE discord_id = $1', [discordId]);
    return { token, id: linha.rows[0].id as string, sub };
  }

  const ressincronizar = (token: string) =>
    request(app.getHttpServer())
      .post('/admin/ressincronizar')
      .set('Authorization', `Bearer ${token}`);
  const sincronizacao = (token: string) =>
    request(app.getHttpServer())
      .get('/admin/sincronizacao')
      .set('Authorization', `Bearer ${token}`);

  const limparPerfis = async (): Promise<void> => {
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles, discord_roles CASCADE');
    await dono.query('COMMIT');
    await dono.query(
      'UPDATE sync_state SET last_full_sync_at = NULL, last_full_sync_started_at = NULL, last_full_sync_ended_at = NULL, last_roles_sync_at = NULL',
    );
  };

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
    await limparPerfis();
    await app.close();
    await dono.end();
    await falsos.fechar();
  });

  beforeEach(async () => {
    falsos.limpar();
    await limparPerfis();
  });

  it('admin aperta Ressincronizar: ex-membro perde o membro, com histórico e cargos relidos (D-02, D-03, D-11, D-15)', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
    falsos.servidorDiscord.cargos = [
      { id: GUILD_ID, name: '@everyone', position: 0 },
      {
        id: CARGO_MEMBRO,
        name: 'Membro',
        color: 0,
        colors: { primary_color: 0xff8800 },
        position: 5,
      },
      { id: CARGO_OUTRO, name: 'Bot', color: 0x112233, position: 2, managed: true },
    ];
    // O membro saiu do servidor.
    falsos.membrosDiscord.set(MEMBRO_ID, {
      modo: 'fora',
      user: { id: MEMBRO_ID, username: 'fulano', global_name: null },
    });

    const res = await ressincronizar(admin.token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', total: 2, conferidos: 2, falhas: 0, cargos: 2 });

    const me = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${membro.token}`);
    expect(me.body.membro).toBe(false);

    const hist = await dono.query(
      `SELECT actor_kind, kind, from_value, to_value FROM role_changes
        WHERE target_profile_id = $1 AND kind = 'membership' ORDER BY occurred_at`,
      [membro.id],
    );
    expect(hist.rows).toEqual([
      { actor_kind: 'discord_sync', kind: 'membership', from_value: 'none', to_value: 'member' },
      { actor_kind: 'discord_sync', kind: 'membership', from_value: 'member', to_value: 'none' },
    ]);

    const cargos = await dono.query(
      'SELECT id, name, color_primary, position, managed, show_badge FROM discord_roles ORDER BY position',
    );
    expect(cargos.rows).toEqual([
      {
        id: CARGO_OUTRO,
        name: 'Bot',
        color_primary: 0x112233,
        position: 2,
        managed: true,
        show_badge: false,
      },
      {
        id: CARGO_MEMBRO,
        name: 'Membro',
        color_primary: 0xff8800,
        position: 5,
        managed: false,
        show_badge: false,
      },
    ]);

    const estado = await sincronizacao(admin.token);
    expect(estado.status).toBe(200);
    expect(estado.body.ultimaConferenciaGeral).toEqual(expect.any(String));
    expect(estado.body.cargosLidosEm).toEqual(expect.any(String));
  });
});
