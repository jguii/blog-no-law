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
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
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
    await dono.query('UPDATE sync_state SET last_full_sync_at = NULL');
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

  // ---- Task 2: último admin, bloqueio, lista e histórico ----

  const get = (token: string, url: string) =>
    request(app.getHttpServer()).get(url).set('Authorization', `Bearer ${token}`);
  const bloquear = (token: string, id: string, bloqueada: boolean) =>
    request(app.getHttpServer())
      .post(`/admin/pessoas/${id}/publicacao`)
      .set('Authorization', `Bearer ${token}`)
      .send({ bloqueada });
  const admins = async () =>
    Number((await dono.query("SELECT count(*) FROM profiles WHERE role = 'admin'")).rows[0].count);

  // Cria perfis direto no banco (paginação), com discord_id e @ distintos.
  async function criarPerfis(
    quantos: number,
    extra: { role?: string; clan?: boolean; blocked?: boolean } = {},
  ): Promise<void> {
    for (let i = 0; i < quantos; i++) {
      const n = String(i).padStart(4, '0');
      await dono.query(
        `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role, clan_member, publish_blocked)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6)`,
        [
          `88800000000000${n}`,
          `extra${n}`,
          `Extra ${n}`,
          extra.role ?? 'none',
          extra.clan ?? false,
          extra.blocked ?? false,
        ],
      );
    }
  }

  describe('último admin e auto-rebaixamento (D-10)', () => {
    it('o único admin não se rebaixa e nada muda', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      for (const papel of ['none', 'moderator']) {
        const res = await mudarPapel(admin.token, admin.id, papel);
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({ codigo: 'ultimo_admin' });
      }
      expect(await admins()).toBe(1);
      expect(await historico('role')).toEqual([]);
    });

    it('com outro admin, rebaixar a si mesmo funciona e o acesso cai na hora (SEC-01)', async () => {
      const a = await entrarComo(BOOT_A, { username: 'chefe' });
      const b = await entrarComo(BOOT_B, { username: 'vice' });
      expect((await mudarPapel(a.token, b.id, 'admin')).status).toBe(200);
      const res = await mudarPapel(a.token, a.id, 'none');
      expect(res.status).toBe(200);
      expect(res.body.rebaixouASiMesmo).toBe(true);
      expect((await get(a.token, '/admin/pessoas')).status).toBe(403);
      expect((await get(b.token, '/admin/pessoas')).status).toBe(200);
    });

    it('dois admins se rebaixando juntos deixam exatamente um', async () => {
      const a = await entrarComo(BOOT_A, { username: 'chefe' });
      const b = await entrarComo(BOOT_B, { username: 'vice' });
      await mudarPapel(a.token, b.id, 'admin');
      const [r1, r2] = await Promise.all([
        mudarPapel(a.token, b.id, 'none'),
        mudarPapel(b.token, a.id, 'none'),
      ]);
      // Quem chega depois do COMMIT do outro já não é admin (403 do RolesGuard); quem passou pelo
      // guard antes esbarra no lock e no último admin (409). Os dois desfechos são corretos.
      const statuses = [r1.status, r2.status].sort((x, y) => x - y);
      expect(statuses[0]).toBe(200);
      expect([403, 409]).toContain(statuses[1]);
      expect(await admins()).toBe(1);
    });

    it('papel igual não grava histórico; id inexistente dá 404; id inválido dá 400', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
      expect((await mudarPapel(admin.token, membro.id, 'none')).status).toBe(200);
      expect(await historico('role')).toEqual([]);
      const nada = await mudarPapel(admin.token, randomUUID(), 'moderator');
      expect(nada.status).toBe(404);
      expect(nada.body).toMatchObject({ codigo: 'nao_encontrado' });
      expect((await mudarPapel(admin.token, 'nao-e-uuid', 'moderator')).status).toBe(400);
      expect((await mudarPapel(admin.token, membro.id, 'member')).status).toBe(400);
    });

    it('moderador, membro e comum recebem 403 em todas as rotas do painel (D-13, D-14)', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
      const comum = await entrarComo('666000111222333444', { username: 'comum' });
      const mod = await entrarComo('666000111222333555', { username: 'mod' });
      await mudarPapel(admin.token, mod.id, 'moderator');
      for (const quem of [membro, comum, mod]) {
        expect((await get(quem.token, '/admin/pessoas')).status).toBe(403);
        expect((await get(quem.token, '/admin/historico')).status).toBe(403);
        expect((await mudarPapel(quem.token, membro.id, 'admin')).status).toBe(403);
        expect((await bloquear(quem.token, membro.id, true)).status).toBe(403);
      }
      expect((await get('', '/admin/historico')).status).toBe(401);
    });
  });

  describe('bloqueio de publicação (D-08)', () => {
    it('bloqueia e desbloqueia um membro, com histórico, sem tirar a condição de membro', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
      const res = await bloquear(admin.token, membro.id, true);
      expect(res.status).toBe(200);
      expect(res.body.pessoa).toMatchObject({ publicacao: 'bloqueada', membro: true });
      const me = await get(membro.token, '/me');
      expect(me.status).toBe(200);
      expect(me.body).toMatchObject({ membro: true, podePublicar: false });
      const volta = await bloquear(admin.token, membro.id, false);
      expect(volta.body.pessoa.publicacao).toBe('liberada');
      expect(await historico('publish_block')).toEqual([
        {
          actor_kind: 'admin',
          actor_profile_id: admin.id,
          from_value: 'liberada',
          to_value: 'bloqueada',
        },
        {
          actor_kind: 'admin',
          actor_profile_id: admin.id,
          from_value: 'bloqueada',
          to_value: 'liberada',
        },
      ]);
      // Repetir o estado atual não grava nada.
      await bloquear(admin.token, membro.id, false);
      expect(await historico('publish_block')).toHaveLength(2);
    });

    it('moderador e admin não têm bloqueio (409); comum sem cargo aceita e fica sem_permissao', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const mod = await entrarComo(MEMBRO_ID, { membro: true, username: 'mod' });
      await mudarPapel(admin.token, mod.id, 'moderator');
      for (const alvo of [mod.id, admin.id]) {
        const res = await bloquear(admin.token, alvo, true);
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({ codigo: 'bloqueio_indisponivel' });
      }
      const comum = await entrarComo('666000111222333444', { username: 'comum' });
      const res = await bloquear(admin.token, comum.id, true);
      expect(res.status).toBe(200);
      const linha = await dono.query('SELECT publish_blocked FROM profiles WHERE id = $1', [
        comum.id,
      ]);
      expect(linha.rows[0].publish_blocked).toBe(true);
      expect((await bloquear(admin.token, randomUUID(), true)).status).toBe(404);
    });
  });

  describe('lista de pessoas (D-12)', () => {
    it('busca por nome e por @ sem diferenciar maiúsculas, sem curinga', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      await dono.query(
        `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name)
         VALUES (gen_random_uuid(), '888000000000000001', 'zeca', 'Zé da Silva'),
                (gen_random_uuid(), '888000000000000002', 'outro', 'ZELDA Fan'),
                (gen_random_uuid(), '888000000000000003', 'sem_nada', 'Pessoa'),
                (gen_random_uuid(), '888000000000000004', 'a_b', '100% certo')`,
      );
      const nomes = async (q: string) =>
        (
          (await get(admin.token, `/admin/pessoas?q=${encodeURIComponent(q)}`)).body.itens as {
            handle: string;
          }[]
        )
          .map((p) => p.handle)
          .sort();
      expect(await nomes('ZE')).toEqual(['outro', 'zeca']);
      expect(await nomes('zeca')).toEqual(['zeca']);
      expect(await nomes('%')).toEqual(['a_b']);
      expect(await nomes('_')).toEqual(['a_b', 'sem_nada']);
      expect(await nomes('\\')).toEqual([]);
    });

    it('filtros por papel, comum, membro e bloqueada; totais separados', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      await criarPerfis(2, { clan: true });
      await criarPerfis(0);
      await dono.query(
        `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role, publish_blocked, clan_member)
         VALUES (gen_random_uuid(), '888100000000000001', 'mod1', 'Mod', 'moderator', false, true),
                (gen_random_uuid(), '888100000000000002', 'comum1', 'Comum', 'none', false, false),
                (gen_random_uuid(), '888100000000000003', 'bloq1', 'Bloq', 'none', true, true)`,
      );
      const handles = async (papel: string) =>
        (await get(admin.token, `/admin/pessoas?papel=${papel}`)).body;
      expect((await handles('admin')).itens).toHaveLength(1);
      expect((await handles('moderator')).itens.map((p: { handle: string }) => p.handle)).toEqual([
        'mod1',
      ]);
      expect((await handles('membro')).itens).toHaveLength(3);
      expect((await handles('comum')).itens.map((p: { handle: string }) => p.handle)).toEqual([
        'comum1',
      ]);
      const bloq = await handles('bloqueada');
      expect(bloq.itens.map((p: { handle: string }) => p.handle)).toEqual(['bloq1']);
      expect(bloq).toMatchObject({ total: 6, totalFiltrado: 1 });
      expect(bloq.itens[0].publicacao).toBe('bloqueada');
    });

    it('50 por página, ordenada por papel e nome, e ultimaConferenciaGeral do sync_state', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      await criarPerfis(50);
      await dono.query("UPDATE sync_state SET last_full_sync_at = '2026-12-01T10:00:00Z'");
      const p1 = await get(admin.token, '/admin/pessoas');
      expect(p1.body).toMatchObject({
        total: 51,
        totalFiltrado: 51,
        pagina: 1,
        paginas: 2,
        ultimaConferenciaGeral: '2026-12-01T10:00:00.000Z',
      });
      expect(p1.body.itens).toHaveLength(50);
      expect(p1.body.itens[0].papel).toBe('admin');
      const p2 = await get(admin.token, '/admin/pessoas?pagina=2');
      expect(p2.body.itens).toHaveLength(1);
      expect(p2.body.pagina).toBe(2);
    });
  });

  describe('histórico (D-11)', () => {
    it('mais recentes primeiro, com autor, alvo, tipo, de e para', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const membro = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
      await mudarPapel(admin.token, membro.id, 'moderator');
      const res = await get(admin.token, '/admin/historico');
      expect(res.status).toBe(200);
      expect(res.body.temMais).toBe(false);
      const [primeira, ...resto] = res.body.itens;
      expect(primeira).toMatchObject({
        autor: { tipo: 'pessoa', handle: 'chefe' },
        alvo: { handle: 'fulano' },
        tipo: 'role',
        de: 'none',
        para: 'moderator',
      });
      const tipos = resto.map((e: { autor: { tipo: string }; tipo: string }) => [
        e.tipo,
        e.autor.tipo,
      ]);
      expect(tipos).toContainEqual(['role', 'bootstrap']);
      expect(tipos).toContainEqual(['membership', 'discord_sync']);
    });

    it('51 entradas indicam temMais na primeira página', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const antes = Number((await dono.query('SELECT count(*) FROM role_changes')).rows[0].count);
      await dono.query(
        `INSERT INTO role_changes (actor_kind, actor_profile_id, target_profile_id, kind, from_value, to_value, occurred_at)
         SELECT 'admin', $1, $1, 'publish_block', 'liberada', 'bloqueada', now() + (g || ' seconds')::interval
           FROM generate_series(1, $2) g`,
        [admin.id, 51 - antes + 1],
      );
      const p1 = await get(admin.token, '/admin/historico');
      expect(p1.body.itens).toHaveLength(50);
      expect(p1.body.temMais).toBe(true);
      const p2 = await get(admin.token, '/admin/historico?pagina=2');
      expect(p2.body.itens.length).toBeGreaterThan(0);
      expect(p2.body.temMais).toBe(false);
    });
  });
});

// Limite de taxa por pessoa (03-20, SEC-01): o balde é o `sub`, nunca o IP da Vercel. App novo por
// caso para zerar o armazenamento em memória do limitador.
describe('limite de taxa por usuário', () => {
  let app: NestExpressApplication;
  let falsos: ExternosFalsos;
  let privateKey: CryptoKey;
  let dono: pg.Client;
  let publicJwk: JWK;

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

  async function subirApp(): Promise<void> {
    const env = envBase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: createLocalJWKSet({ keys: [publicJwk] }) })],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  }

  async function novoUsuario(discordId: string): Promise<{ token: string; sub: string }> {
    const sub = randomUUID();
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setIssuer(`${falsos.supabaseUrl}/auth/v1`)
      .setAudience('authenticated')
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
    falsos.usuariosSupabase.set(token, {
      tipo: 'ok',
      body: { id: sub, identities: [{ provider: 'discord', id: discordId }] },
    });
    falsos.membrosDiscord.set(discordId, {
      modo: 'ok',
      roles: [CARGO_MEMBRO],
      user: { id: discordId, username: `u${discordId.slice(-4)}`, global_name: null },
    });
    return { token, sub };
  }

  const sessao = (token: string) =>
    request(app.getHttpServer()).post('/me/sessao').set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    falsos = await iniciarExternosFalsos(GUILD_ID);
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    publicJwk = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };
    dono = new pg.Client({ connectionString: inject('adminDbUrl') });
    await dono.connect();
  });

  afterAll(async () => {
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
    await dono.query('UPDATE sync_state SET last_full_sync_at = NULL');
    await dono.end();
    await falsos.fechar();
  });

  beforeEach(async () => {
    falsos.limpar();
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
    await subirApp();
  });

  afterEach(async () => {
    await app.close();
  });

  it('o 21º login do mesmo usuário recebe 429 e outro usuário entra normalmente (T-03-61)', async () => {
    const a = await novoUsuario(MEMBRO_ID);
    const b = await novoUsuario('777000111222333555');
    for (let i = 1; i <= 20; i++) {
      expect((await sessao(a.token)).status, `chamada ${i}`).toBe(200);
    }
    expect((await sessao(a.token)).status).toBe(429);
    expect((await sessao(b.token)).status).toBe(200);
  });

  it('a 31ª mutação do painel do mesmo admin em um minuto recebe 429', async () => {
    const admin = await novoUsuario(BOOT_A);
    expect((await sessao(admin.token)).status).toBe(200);
    const alvo = await novoUsuario(MEMBRO_ID);
    expect((await sessao(alvo.token)).status).toBe(200);
    const { rows } = await dono.query('SELECT id FROM profiles WHERE discord_id = $1', [MEMBRO_ID]);
    const id = rows[0].id as string;
    const mutar = () =>
      request(app.getHttpServer())
        .post(`/admin/pessoas/${id}/publicacao`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ bloqueada: false });
    for (let i = 1; i <= 30; i++) {
      expect((await mutar()).status, `mutação ${i}`).not.toBe(429);
    }
    expect((await mutar()).status).toBe(429);
  });

  it('200 chamadas a /health/live ficam fora do limitador', async () => {
    for (let i = 1; i <= 200; i++) {
      expect((await request(app.getHttpServer()).get('/health/live')).status, `ping ${i}`).toBe(
        200,
      );
    }
  });
});
