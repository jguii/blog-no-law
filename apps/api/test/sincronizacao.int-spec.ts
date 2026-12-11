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
import { DiscordSyncService } from '../src/discord/discord-sync.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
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

  const insignias = (token: string) =>
    request(app.getHttpServer()).get('/admin/insignias').set('Authorization', `Bearer ${token}`);
  const salvarInsignias = (token: string, corpo: unknown) =>
    request(app.getHttpServer())
      .put('/admin/insignias')
      .set('Authorization', `Bearer ${token}`)
      .send(corpo as object);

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

  // ---- Task 2: rodada segura, claim atômico e rotina diária ----

  const OUTRO_ID = '777000111222333555';

  const estadoSync = async () =>
    (
      await dono.query(
        'SELECT last_full_sync_at, last_full_sync_started_at, last_full_sync_ended_at FROM sync_state',
      )
    ).rows[0] as {
      last_full_sync_at: Date | null;
      last_full_sync_started_at: Date | null;
      last_full_sync_ended_at: Date | null;
    };
  const perfil = async (id: string) =>
    (await dono.query('SELECT clan_member, last_check_failed_at FROM profiles WHERE id = $1', [id]))
      .rows[0] as { clan_member: boolean; last_check_failed_at: Date | null };
  const historicoDe = async (id: string) =>
    Number(
      (await dono.query('SELECT count(*) FROM role_changes WHERE target_profile_id = $1', [id]))
        .rows[0].count,
    );
  const atrasarSync = (inicio: string, fim: string) =>
    dono.query(
      `UPDATE sync_state SET last_full_sync_started_at = now() - $1::interval,
                             last_full_sync_ended_at = now() - $2::interval`,
      [inicio, fim],
    );
  const cargoPadrao = [{ id: CARGO_MEMBRO, name: 'Membro', position: 1 }];

  it('falha do Discord para um perfil mantém o estado dele e a rodada fica parcial (D-04)', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    const a = await entrarComo(MEMBRO_ID, { membro: true, username: 'ana' });
    const b = await entrarComo(OUTRO_ID, { membro: true, username: 'bia' });
    falsos.servidorDiscord.cargos = cargoPadrao;
    const antes = await historicoDe(b.id);
    falsos.membrosDiscord.set(OUTRO_ID, { modo: 'falha', status: 500 });
    falsos.membrosDiscord.set(MEMBRO_ID, {
      modo: 'fora',
      user: { id: MEMBRO_ID, username: 'ana', global_name: null },
    });

    const res = await ressincronizar(admin.token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'parcial', total: 3, conferidos: 2, falhas: 1, cargos: 1 });
    expect(await perfil(b.id)).toMatchObject({ clan_member: true });
    expect((await perfil(b.id)).last_check_failed_at).not.toBeNull();
    expect(await historicoDe(b.id)).toBe(antes);
    expect((await perfil(a.id)).clan_member).toBe(false);
    expect((await estadoSync()).last_full_sync_at).not.toBeNull();
  });

  it('401 do bot interrompe a rodada sem mexer em ninguém e sem avançar a conferência geral', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    const a = await entrarComo(MEMBRO_ID, { membro: true, username: 'ana' });
    await entrarComo(OUTRO_ID, { membro: true, username: 'bia' });
    falsos.servidorDiscord.cargos = cargoPadrao;
    for (const id of [ADMIN_ID, MEMBRO_ID, OUTRO_ID]) {
      falsos.membrosDiscord.set(id, { modo: 'falha', status: 401 });
    }
    falsos.chamadasDiscord.length = 0;

    const res = await ressincronizar(admin.token);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'falhou', total: 3, conferidos: 0, falhas: 3, cargos: 1 });
    const consultas = falsos.chamadasDiscord.filter((c) => c.url.includes('/members/'));
    expect(consultas).toHaveLength(1);
    expect(await perfil(a.id)).toEqual({ clan_member: true, last_check_failed_at: null });
    expect((await estadoSync()).last_full_sync_at).toBeNull();
    expect((await estadoSync()).last_full_sync_ended_at).not.toBeNull();

    // O token do bot é restaurado: a rodada seguinte funciona.
    for (const [id, nome] of [
      [ADMIN_ID, 'chefe'],
      [MEMBRO_ID, 'ana'],
      [OUTRO_ID, 'bia'],
    ] as const) {
      falsos.membrosDiscord.set(id, {
        modo: 'ok',
        roles: [CARGO_MEMBRO],
        user: { id, username: nome, global_name: null },
      });
    }
    await atrasarSync('10 minutes', '9 minutes');
    const depois = await ressincronizar(admin.token);
    expect(depois.body).toMatchObject({ status: 'ok', conferidos: 3 });
  });

  it('falha ao ler os cargos derruba a rodada sem tocar em perfis', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    const a = await entrarComo(MEMBRO_ID, { membro: true, username: 'ana' });
    falsos.servidorDiscord.falha = 403;
    falsos.membrosDiscord.set(MEMBRO_ID, {
      modo: 'fora',
      user: { id: MEMBRO_ID, username: 'ana', global_name: null },
    });
    const res = await ressincronizar(admin.token);
    expect(res.body).toEqual({ status: 'falhou', total: 2, conferidos: 0, falhas: 2, cargos: 0 });
    expect((await perfil(a.id)).clan_member).toBe(true);
    expect((await estadoSync()).last_full_sync_at).toBeNull();
  });

  it('duas rodadas não correm juntas e o admin espera 1 minuto entre pedidos', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    await entrarComo(MEMBRO_ID, { membro: true, username: 'ana' });
    falsos.servidorDiscord.cargos = cargoPadrao;
    falsos.membrosDiscord.set(MEMBRO_ID, { modo: 'lento', ms: 300 });

    const [x, y] = await Promise.all([ressincronizar(admin.token), ressincronizar(admin.token)]);
    expect([x.status, y.status].sort((p, q) => p - q)).toEqual([200, 409]);
    const recusada = x.status === 409 ? x : y;
    expect(recusada.body).toMatchObject({ codigo: 'sincronizacao_recente' });

    const terceira = await ressincronizar(admin.token);
    expect(terceira.status).toBe(409);
    expect(terceira.body).toMatchObject({ codigo: 'sincronizacao_recente' });

    await atrasarSync('3 minutes', '2 minutes');
    falsos.membrosDiscord.delete(MEMBRO_ID);
    expect((await ressincronizar(admin.token)).status).toBe(200);
  });

  it('rodada em andamento recusa e rodada que morreu perde a vez depois do lease de 15 min', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    falsos.servidorDiscord.cargos = cargoPadrao;

    // Em andamento: começou há 1 min e o fim registrado é anterior ao começo.
    await atrasarSync('1 minute', '10 minutes');
    expect((await ressincronizar(admin.token)).status).toBe(409);

    // Morreu: começou há 20 min e nunca terminou.
    await atrasarSync('20 minutes', '30 minutes');
    expect((await ressincronizar(admin.token)).status).toBe(200);
  });

  it('cargos: o apagado sai, o renomeado atualiza sem mexer em show_badge, o novo entra oculto (D-15)', async () => {
    const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
    const APAGADO = '999000000000000001';
    await dono.query(
      `INSERT INTO discord_roles (id, name, color_primary, position, managed, show_badge)
       VALUES ($1, 'Velho', 1, 1, false, true), ($2, 'Antigo nome', 2, 2, false, true)`,
      [APAGADO, CARGO_MEMBRO],
    );
    falsos.servidorDiscord.cargos = [
      { id: GUILD_ID, name: '@everyone', position: 0 },
      { id: CARGO_MEMBRO, name: 'Novo nome', colors: { primary_color: 0xabcdef }, position: 9 },
      { id: CARGO_OUTRO, name: 'Recém-chegado', color: 0x010203, position: 3 },
    ];
    expect((await ressincronizar(admin.token)).body.cargos).toBe(2);
    const linhas = await dono.query(
      'SELECT id, name, color_primary, position, show_badge FROM discord_roles ORDER BY position',
    );
    expect(linhas.rows).toEqual([
      {
        id: CARGO_OUTRO,
        name: 'Recém-chegado',
        color_primary: 0x010203,
        position: 3,
        show_badge: false,
      },
      {
        id: CARGO_MEMBRO,
        name: 'Novo nome',
        color_primary: 0xabcdef,
        position: 9,
        show_badge: true,
      },
    ]);
  });

  describe('insígnias (D-15, D-16)', () => {
    const BAIXO = '300000000000000001';
    const ALTO = '300000000000000002';
    const GERENCIADO = '300000000000000003';
    const DESCONHECIDO = '300000000000000099';

    async function semear(): Promise<void> {
      await dono.query(
        `INSERT INTO discord_roles (id, name, color_primary, position, managed, show_badge) VALUES
           ($1, 'Baixo', 255, 2, false, false),
           ($2, 'Alto', 65280, 9, false, true),
           ($3, 'Bot', 1, 5, true, false),
           ($4, 'Membro', 0, 4, false, false)`,
        [BAIXO, ALTO, GERENCIADO, CARGO_MEMBRO],
      );
      await dono.query('UPDATE sync_state SET last_roles_sync_at = now() WHERE id = 1');
    }

    it('GET lista só os não gerenciados, da posição maior para a menor, com marcas e lidosEm', async () => {
      const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
      await semear();
      const res = await insignias(admin.token);
      expect(res.status).toBe(200);
      expect(res.body.cargos).toEqual([
        { id: ALTO, nome: 'Alto', cor: 65280, posicao: 9, visivel: true, daMembro: false },
        { id: CARGO_MEMBRO, nome: 'Membro', cor: 0, posicao: 4, visivel: false, daMembro: true },
        { id: BAIXO, nome: 'Baixo', cor: 255, posicao: 2, visivel: false, daMembro: false },
      ]);
      expect(typeof res.body.lidosEm).toBe('string');
    });

    it('GET sem leitura de cargos devolve lista vazia e lidosEm nulo', async () => {
      const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
      const res = await insignias(admin.token);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ cargos: [], lidosEm: null });
    });

    it('PUT marca os escolhidos, desmarca o resto e ignora gerenciado e desconhecido', async () => {
      const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
      await semear();
      const res = await salvarInsignias(admin.token, {
        visiveis: [BAIXO, GERENCIADO, DESCONHECIDO],
      });
      expect(res.status).toBe(200);
      expect(
        res.body.cargos.map((c: { id: string; visivel: boolean }) => [c.id, c.visivel]),
      ).toEqual([
        [ALTO, false],
        [CARGO_MEMBRO, false],
        [BAIXO, true],
      ]);
      const linhas = await dono.query('SELECT id, show_badge FROM discord_roles ORDER BY id');
      expect(linhas.rows.filter((l) => l.show_badge).map((l) => l.id)).toEqual([BAIXO]);
      const naoGerenciado = await dono.query(`SELECT 1 FROM discord_roles WHERE id = $1`, [
        DESCONHECIDO,
      ]);
      expect(naoGerenciado.rowCount).toBe(0);
    });

    it('PUT com lista vazia oculta todas', async () => {
      const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
      await semear();
      const res = await salvarInsignias(admin.token, { visiveis: [] });
      expect(res.status).toBe(200);
      const linhas = await dono.query('SELECT 1 FROM discord_roles WHERE show_badge');
      expect(linhas.rowCount).toBe(0);
    });

    it('PUT com chave extra ou ID inválido é 400 e não grava', async () => {
      const admin = await entrarComo(ADMIN_ID, { username: 'chefe' });
      await semear();
      expect((await salvarInsignias(admin.token, { visiveis: [], extra: 1 })).status).toBe(400);
      expect((await salvarInsignias(admin.token, { visiveis: ['abc'] })).status).toBe(400);
      expect((await salvarInsignias(admin.token, {})).status).toBe(400);
      const alto = await dono.query('SELECT show_badge FROM discord_roles WHERE id = $1', [ALTO]);
      expect(alto.rows[0].show_badge).toBe(true);
    });

    it('moderador recebe 403 em GET e PUT e nada muda', async () => {
      await entrarComo(ADMIN_ID, { username: 'chefe' });
      const mod = await entrarComo('888000000000000001', { username: 'moda' });
      await dono.query(`UPDATE profiles SET role = 'moderator' WHERE id = $1`, [mod.id]);
      await semear();
      expect((await insignias(mod.token)).status).toBe(403);
      expect((await salvarInsignias(mod.token, { visiveis: [BAIXO] })).status).toBe(403);
      const alto = await dono.query('SELECT show_badge FROM discord_roles WHERE id = $1', [ALTO]);
      expect(alto.rows[0].show_badge).toBe(true);
    });
  });

  describe('rotina diária', () => {
    const criar = async () => {
      const { DiscordSyncScheduler } = await import('../src/discord/discord-sync.scheduler.js');
      return new DiscordSyncScheduler(app.get(DiscordSyncService), app.get(PrismaService));
    };

    it('roda quando a conferência geral é nula ou tem mais de 24 h, e não roda com 2 h', async () => {
      await entrarComo(ADMIN_ID, { username: 'chefe' });
      const ex = await entrarComo(MEMBRO_ID, { membro: true, username: 'ana' });
      falsos.servidorDiscord.cargos = cargoPadrao;
      falsos.membrosDiscord.set(MEMBRO_ID, {
        modo: 'fora',
        user: { id: MEMBRO_ID, username: 'ana', global_name: null },
      });
      const scheduler = await criar();

      await dono.query("UPDATE sync_state SET last_full_sync_at = now() - interval '2 hours'");
      await scheduler.talvezSincronizar();
      expect((await perfil(ex.id)).clan_member).toBe(true);

      await dono.query("UPDATE sync_state SET last_full_sync_at = now() - interval '25 hours'");
      await scheduler.talvezSincronizar();
      expect((await perfil(ex.id)).clan_member).toBe(false);
      const historico = await dono.query(
        "SELECT actor_kind FROM role_changes WHERE target_profile_id = $1 AND to_value = 'none'",
        [ex.id],
      );
      expect(historico.rows).toEqual([{ actor_kind: 'discord_sync' }]);

      await dono.query(
        'UPDATE sync_state SET last_full_sync_at = NULL, last_full_sync_started_at = NULL, last_full_sync_ended_at = NULL',
      );
      falsos.chamadasDiscord.length = 0;
      await scheduler.talvezSincronizar();
      expect(falsos.chamadasDiscord.length).toBeGreaterThan(0);
    });

    it('uma exceção dentro da rodada vira log sem derrubar o processo', async () => {
      const { DiscordSyncScheduler } = await import('../src/discord/discord-sync.scheduler.js');
      const quebrado = {
        sincronizarTudo: () => Promise.reject(new Error('boom')),
      } as unknown as DiscordSyncService;
      const scheduler = new DiscordSyncScheduler(quebrado, app.get(PrismaService));
      await expect(scheduler.talvezSincronizar()).resolves.toBeUndefined();
    });

    it('com DISCORD_SYNC_ENABLED=false o scheduler não é registrado e com true ele entra', async () => {
      const { DiscordSyncScheduler } = await import('../src/discord/discord-sync.scheduler.js');
      expect(() => app.get(DiscordSyncScheduler, { strict: false })).toThrow();

      const env = loadEnv({
        GIT_SHA: 'int',
        NODE_ENV: 'test',
        DATABASE_URL: inject('appApiUrl'),
        DISCORD_SYNC_ENABLED: 'true',
      });
      const moduleRef = await Test.createTestingModule({
        imports: [AppModule.forRoot(env)],
      }).compile();
      const ligado = moduleRef.createNestApplication<NestExpressApplication>();
      await ligado.init();
      expect(ligado.get(DiscordSyncScheduler, { strict: false })).toBeInstanceOf(
        DiscordSyncScheduler,
      );
      await ligado.close();
    });
  });
});
