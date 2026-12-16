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
import { DISCORD_CLIENT, DiscordRestClient } from '../src/discord/discord.client.js';
import {
  iniciarExternosFalsos,
  type ExternosFalsos,
  type ModoDiscord,
  type RespostaSupabase,
} from './support/externos-falsos.js';

// Caso do tracer (03-06): membro do clã entra e sai com perfil criado. Postgres real como
// `app_api`, Supabase Auth e Discord falsos em porta 0, JWT ES256 assinado no próprio teste.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const BOT_TOKEN = 'bot-token-de-teste';
const PUBLISHABLE_KEY = 'sb_publishable_teste';
const KID = 'sessao-es256-key';
const DISCORD_ID = '777000111222333444';
const DISCORD_ID_FORJADO = '999999999999999999';
const BOOT_A = '555000000000000001';
const BOOT_B = '555000000000000002';

describe('POST /me/sessao e GET /me (tracer)', () => {
  let app: NestExpressApplication;
  let falsos: ExternosFalsos;
  let privateKey: CryptoKey;
  let dono: pg.Client;
  let resolver: ReturnType<typeof createLocalJWKSet>;

  const envBase = (): AppEnv =>
    loadEnv({
      GIT_SHA: 'int',
      NODE_ENV: 'test',
      DATABASE_URL: inject('appApiUrl'),
      SUPABASE_URL: falsos.supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      DISCORD_BOT_TOKEN: BOT_TOKEN,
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

  beforeAll(async () => {
    falsos = await iniciarExternosFalsos(GUILD_ID);
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };

    dono = new pg.Client({ connectionString: inject('adminDbUrl') });
    await dono.connect();

    resolver = createLocalJWKSet({ keys: [publicJwk] });
    const env = envBase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: resolver })],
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

  // ---- Task 2: regras da conferência e da sessão ----

  const membroNoDiscord = (
    id: string,
    username = 'fulano',
    nick: string | null = null,
  ): ModoDiscord => ({
    modo: 'ok',
    roles: [CARGO_MEMBRO],
    nick,
    user: { id, username, global_name: null },
  });
  const comumNoDiscord = (id: string, username = 'fulano'): ModoDiscord => ({
    modo: 'ok',
    roles: ['444444444444444444'],
    user: { id, username, global_name: null },
  });

  // Cadastra o usuário nos falsos e devolve o token. O `sub` é o do JWT.
  async function preparar(
    discordId: string,
    discord: ModoDiscord,
    { sub = randomUUID(), supabase }: { sub?: string; supabase?: RespostaSupabase } = {},
  ): Promise<{ sub: string; token: string }> {
    const token = await assinar(sub);
    falsos.usuariosSupabase.set(
      token,
      supabase ?? {
        tipo: 'ok',
        body: {
          id: sub,
          email: 'pessoa.privada@exemplo.test',
          identities: [{ provider: 'discord', id: discordId }],
        },
      },
    );
    falsos.membrosDiscord.set(discordId, discord);
    return { sub, token };
  }

  const entrar = (token: string, alvo: NestExpressApplication = app) =>
    request(alvo.getHttpServer()).post('/me/sessao').set('Authorization', `Bearer ${token}`);

  const historico = async (kind: string) =>
    (
      await dono.query(
        'SELECT from_value, to_value, actor_kind FROM role_changes WHERE kind = $1 ORDER BY occurred_at',
        [kind],
      )
    ).rows;

  it('quem está no servidor sem o cargo entra como comum e não gera histórico (D-01)', async () => {
    const { token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID));
    const res = await entrar(token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ membro: false, podePublicar: false, temPerfilPublico: false });
    expect(await historico('membership')).toEqual([]);
  });

  it('quem perdeu o cargo deixa de ser membro no próximo login (D-03)', async () => {
    const { token } = await preparar(DISCORD_ID, membroNoDiscord(DISCORD_ID));
    expect((await entrar(token)).body.membro).toBe(true);
    falsos.membrosDiscord.set(DISCORD_ID, comumNoDiscord(DISCORD_ID));
    const res = await entrar(token);
    expect(res.body).toMatchObject({ membro: false, primeiroLogin: false, conferencia: 'ok' });
    expect(await historico('membership')).toEqual([
      { from_value: 'none', to_value: 'member', actor_kind: 'discord_sync' },
      { from_value: 'member', to_value: 'none', actor_kind: 'discord_sync' },
    ]);
  });

  it('quem voltou ao servidor com o cargo recupera a condição de membro (D-03)', async () => {
    const { token } = await preparar(DISCORD_ID, {
      modo: 'fora',
      user: { id: DISCORD_ID, username: 'fulano' },
    });
    expect((await entrar(token)).body.membro).toBe(false);
    falsos.membrosDiscord.set(DISCORD_ID, membroNoDiscord(DISCORD_ID));
    expect((await entrar(token)).body.membro).toBe(true);
  });

  it('Discord com falha mantém o último estado e não escreve histórico (D-04)', async () => {
    const { token } = await preparar(DISCORD_ID, membroNoDiscord(DISCORD_ID));
    await entrar(token);
    for (const status of [500, 403, 401]) {
      falsos.membrosDiscord.set(DISCORD_ID, { modo: 'falha', status });
      const res = await entrar(token);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ membro: true, conferencia: 'falhou' });
    }
    expect(await historico('membership')).toHaveLength(1);
    const { rows } = await dono.query('SELECT last_check_failed_at FROM profiles');
    expect(rows[0].last_check_failed_at).not.toBeNull();
  });

  it('usuário novo com o Discord em falha entra como comum e "nunca" conferido (AUTH-03)', async () => {
    const { token } = await preparar(DISCORD_ID, { modo: 'falha', status: 500 });
    const res = await entrar(token);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      membro: false,
      primeiroLogin: true,
      conferencia: 'nunca',
      perfil: { handle: `u${DISCORD_ID}` },
    });
  });

  it('usuário novo com o Discord lento além do prazo entra como comum (D-04)', async () => {
    const env = envBase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: resolver })],
    })
      .overrideProvider(DISCORD_CLIENT)
      .useValue(new DiscordRestClient(env, { timeout: 300, retries: 0 }))
      .compile();
    const lento = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(lento, env);
    await lento.init();
    try {
      const { token } = await preparar(DISCORD_ID, { modo: 'lento', ms: 2000 });
      const res = await entrar(token, lento);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ membro: false, conferencia: 'nunca' });
    } finally {
      await lento.close();
    }
  });

  describe('primeiro admin pela variável (D-09)', () => {
    const papeis = async () =>
      (await dono.query("SELECT discord_id, role FROM profiles WHERE role = 'admin'")).rows;

    it('promove o ID da variável quando não há admin e registra o bootstrap', async () => {
      const { token } = await preparar(BOOT_A, comumNoDiscord(BOOT_A, 'chefe'));
      const res = await entrar(token);
      expect(res.body).toMatchObject({ papel: 'admin', podePublicar: true, membro: false });
      expect(await historico('role')).toEqual([
        { from_value: 'none', to_value: 'admin', actor_kind: 'bootstrap' },
      ]);
    });

    it('com um admin existente, o ID da variável entra como comum', async () => {
      const primeiro = await preparar(BOOT_A, comumNoDiscord(BOOT_A, 'chefe'));
      await entrar(primeiro.token);
      const segundo = await preparar(BOOT_B, comumNoDiscord(BOOT_B, 'vice'));
      const res = await entrar(segundo.token);
      expect(res.body.papel).toBe('none');
      expect(await papeis()).toHaveLength(1);
    });

    it('dois IDs da variável entrando em paralelo geram um só admin', async () => {
      const a = await preparar(BOOT_A, comumNoDiscord(BOOT_A, 'chefe'));
      const b = await preparar(BOOT_B, comumNoDiscord(BOOT_B, 'vice'));
      const [ra, rb] = await Promise.all([entrar(a.token), entrar(b.token)]);
      expect([ra.status, rb.status]).toEqual([200, 200]);
      expect(await papeis()).toHaveLength(1);
      expect(await historico('role')).toHaveLength(1);
    });
  });

  describe('@ do perfil (D-20)', () => {
    it('troca de username guarda o antigo em profile_handles', async () => {
      const { sub, token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID, 'antigo'));
      expect((await entrar(token)).body.perfil.handle).toBe('antigo');
      falsos.membrosDiscord.set(DISCORD_ID, comumNoDiscord(DISCORD_ID, 'novo'));
      expect((await entrar(token)).body.perfil.handle).toBe('novo');
      const { rows } = await dono.query(
        'SELECT h.handle FROM profile_handles h JOIN profiles p ON p.id = h.profile_id WHERE p.auth_user_id = $1',
        [sub],
      );
      expect(rows).toEqual([{ handle: 'antigo' }]);
    });

    it('um @ ocupado por outro perfil faz o outro cair para u<id>', async () => {
      const outroId = '888000000000000001';
      const a = await preparar(outroId, comumNoDiscord(outroId, 'disputado'));
      expect((await entrar(a.token)).body.perfil.handle).toBe('disputado');
      const b = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID, 'disputado'));
      expect((await entrar(b.token)).body.perfil.handle).toBe('disputado');
      const { rows } = await dono.query(
        'SELECT discord_id, handle FROM profiles ORDER BY discord_id',
      );
      expect(rows).toEqual([
        { discord_id: DISCORD_ID, handle: 'disputado' },
        { discord_id: outroId, handle: `u${outroId}` },
      ]);
    });
  });

  it('duas chamadas simultâneas do mesmo usuário novo criam um só perfil (SEC-01)', async () => {
    const { token } = await preparar(DISCORD_ID, membroNoDiscord(DISCORD_ID));
    const respostas = await Promise.all([entrar(token), entrar(token)]);
    expect(respostas.map((r) => r.status)).toEqual([200, 200]);
    expect(respostas.filter((r) => r.body.primeiroLogin === true)).toHaveLength(1);
    const { rows } = await dono.query('SELECT count(*)::int AS n FROM profiles');
    expect(rows[0].n).toBe(1);
    expect(await historico('membership')).toHaveLength(1);
  });

  describe('identidade', () => {
    it('sem identidade do Discord: 403 sem_identidade_discord e nenhum perfil', async () => {
      const sub = randomUUID();
      const { token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID), {
        sub,
        supabase: { tipo: 'ok', body: { id: sub, identities: [{ provider: 'email', id: sub }] } },
      });
      const res = await entrar(token);
      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ codigo: 'sem_identidade_discord' });
      const { rows } = await dono.query('SELECT count(*)::int AS n FROM profiles');
      expect(rows[0].n).toBe(0);
    });

    it('Supabase recusando o token: 401', async () => {
      const { token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID), {
        supabase: { tipo: 'status', status: 401 },
      });
      expect((await entrar(token)).status).toBe(401);
    });

    it('Supabase fora: 503', async () => {
      const { token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID), {
        supabase: { tipo: 'status', status: 500 },
      });
      expect((await entrar(token)).status).toBe(503);
    });

    it('usuário do Supabase diferente do sub do token: 401', async () => {
      const { token } = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID), {
        supabase: {
          tipo: 'ok',
          body: { id: randomUUID(), identities: [{ provider: 'discord', id: DISCORD_ID }] },
        },
      });
      expect((await entrar(token)).status).toBe(401);
    });

    it('mesmo discord_id com outro auth_user_id: 409 conta_divergente', async () => {
      const primeiro = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID));
      expect((await entrar(primeiro.token)).status).toBe(200);
      const segundo = await preparar(DISCORD_ID, comumNoDiscord(DISCORD_ID));
      const res = await entrar(segundo.token);
      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ codigo: 'conta_divergente' });
    });

    it('GET /me sem perfil: 404 sem_perfil', async () => {
      const token = await assinar(randomUUID());
      const res = await request(app.getHttpServer())
        .get('/me')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({ codigo: 'sem_perfil' });
    });
  });

  it('nenhuma resposta nem coluna tem e-mail (D-27)', async () => {
    const { token } = await preparar(DISCORD_ID, membroNoDiscord(DISCORD_ID));
    const sessao = await entrar(token);
    const me = await request(app.getHttpServer())
      .get('/me')
      .set('Authorization', `Bearer ${token}`);
    for (const corpo of [sessao.text, me.text]) {
      expect(corpo).not.toMatch(/email/i);
      expect(corpo).not.toContain('pessoa.privada');
    }
    const { rows } = await dono.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'profiles' AND column_name ILIKE '%mail%'",
    );
    expect(rows).toEqual([]);
  });

  it('sem banco configurado as duas rotas respondem 503', async () => {
    const env = { ...envBase(), DATABASE_URL: undefined } as AppEnv;
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: resolver })],
    }).compile();
    const semBanco = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(semBanco, env);
    await semBanco.init();
    try {
      const { token } = await preparar(DISCORD_ID, membroNoDiscord(DISCORD_ID));
      expect((await entrar(token, semBanco)).status).toBe(503);
      const me = await request(semBanco.getHttpServer())
        .get('/me')
        .set('Authorization', `Bearer ${token}`);
      expect(me.status).toBe(503);
    } finally {
      await semBanco.close();
    }
  });
});
