import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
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
import { PapeisService } from '../src/identidade/papeis.service.js';
import { iniciarExternosFalsos, type ExternosFalsos } from './support/externos-falsos.js';

// Invariantes sob concorrência e sob estado que mudou entre o guard e a transação (WR-04, WR-05,
// WR-08 da revisão da fase 3). Postgres real como `app_api`, Supabase e Discord falsos.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const KID = 'corridas-es256-key';
const BOOT_A = '555000000000000001';
const BOOT_B = '555000000000000002';
const MEMBRO_ID = '777000111222333444';

describe('identidade: invariantes sob concorrência', () => {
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

  const papelNoBanco = async (id: string): Promise<string> =>
    (await dono.query('SELECT role FROM profiles WHERE id = $1', [id])).rows[0].role as string;

  async function limparTudo(): Promise<void> {
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles CASCADE');
    await dono.query('COMMIT');
  }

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
    await limparTudo();
    await dono.query('UPDATE sync_state SET last_full_sync_at = NULL');
    await app.close();
    await dono.end();
    await falsos.fechar();
  });

  beforeEach(async () => {
    falsos.limpar();
    await limparTudo();
  });

  describe('WR-05: o ator é revalidado dentro da transação', () => {
    // O guard já deixou a requisição passar quando o ator era admin; antes da transação abrir, outro
    // admin o rebaixou. O serviço tem que recusar, e nada pode ser gravado em nome do ex-admin.
    async function cenario(): Promise<{ exAdmin: { id: string }; alvo: { id: string } }> {
      const a = await entrarComo(BOOT_A, { username: 'chefe' });
      const b = await entrarComo(BOOT_B, { username: 'vice' });
      await dono.query("UPDATE profiles SET role = 'admin' WHERE id = $1", [b.id]);
      const alvo = await entrarComo(MEMBRO_ID, { membro: true, username: 'fulano' });
      await dono.query("UPDATE profiles SET role = 'none' WHERE id = $1", [b.id]);
      expect(await papelNoBanco(a.id)).toBe('admin');
      return { exAdmin: b, alvo };
    }

    it('mudarPapel recusa com 403 quando o ator deixou de ser admin e não grava nada', async () => {
      const { exAdmin, alvo } = await cenario();

      await expect(
        app.get(PapeisService).mudarPapel(exAdmin.id, alvo.id, 'moderator'),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(await papelNoBanco(alvo.id)).toBe('none');
      const historico = await dono.query(
        "SELECT 1 FROM role_changes WHERE actor_profile_id = $1 AND actor_kind = 'admin'",
        [exAdmin.id],
      );
      expect(historico.rowCount).toBe(0);
    });

    it('definirBloqueio recusa com 403 quando o ator deixou de ser admin e não grava nada', async () => {
      const { exAdmin, alvo } = await cenario();

      await expect(
        app.get(PapeisService).definirBloqueio(exAdmin.id, alvo.id, true),
      ).rejects.toBeInstanceOf(ForbiddenException);

      const linha = await dono.query('SELECT publish_blocked FROM profiles WHERE id = $1', [
        alvo.id,
      ]);
      expect(linha.rows[0].publish_blocked).toBe(false);
    });
  });
  describe('WR-08: login com bootstrap e mudança de papel travam na mesma ordem', () => {
    const esperar = (ms: number): Promise<void> =>
      new Promise((resolve) => setTimeout(resolve, ms));

    // Quantas conexões do banco de teste estão paradas esperando uma trava.
    async function esperandoTrava(minimo: number): Promise<void> {
      for (let i = 0; i < 100; i += 1) {
        const r = await dono.query(
          `SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        if ((r.rows[0].n as number) >= minimo) return;
        await esperar(50);
      }
      throw new Error(`menos de ${minimo} conexões esperando trava`);
    }

    it('não dá deadlock quando o admin muda o papel de quem está entrando com ID de bootstrap', async () => {
      const admin = await entrarComo(BOOT_A, { username: 'chefe' });
      const alvo = await entrarComo(BOOT_B, { username: 'vice' });
      expect(await papelNoBanco(alvo.id)).toBe('none');

      // Um cliente externo segura o lock dos admins para os dois chegarem ao banco "ao mesmo tempo".
      const segurador = new pg.Client({ connectionString: inject('adminDbUrl') });
      await segurador.connect();
      await segurador.query('BEGIN');
      await segurador.query("SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))");
      try {
        const mudanca = app.get(PapeisService).mudarPapel(admin.id, alvo.id, 'moderator');
        const resultadoMudanca = mudanca.then(
          (valor) => ({ ok: true as const, valor }),
          (erro: unknown) => ({ ok: false as const, erro }),
        );
        await esperandoTrava(1);
        const login = request(app.getHttpServer())
          .post('/me/sessao')
          .set('Authorization', `Bearer ${alvo.token}`)
          .then((res) => res);
        await esperandoTrava(2);
        await segurador.query('COMMIT');

        const [resMudanca, resLogin] = await Promise.all([resultadoMudanca, login]);

        expect(resMudanca.ok).toBe(true);
        expect(resLogin.status).toBe(200);
        expect(await papelNoBanco(alvo.id)).toBe('moderator');
      } finally {
        await segurador.query('ROLLBACK').catch(() => undefined);
        await segurador.end();
      }
    });

    // O histórico referencia o ator por chave estrangeira, o que pede um `FOR KEY SHARE` na linha
    // dele. Se a trava do alvo fosse `FOR UPDATE`, o ator travado como alvo por outra transação
    // fecharia um ciclo com o lock dos admins.
    it('não dá deadlock quando dois admins se rebaixam ao mesmo tempo, com o lock já disputado', async () => {
      const a = await entrarComo(BOOT_A, { username: 'chefe' });
      const b = await entrarComo(BOOT_B, { username: 'vice' });
      await dono.query("UPDATE profiles SET role = 'admin' WHERE id = $1", [b.id]);

      const segurador = new pg.Client({ connectionString: inject('adminDbUrl') });
      await segurador.connect();
      await segurador.query('BEGIN');
      await segurador.query("SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))");
      try {
        const papeis = app.get(PapeisService);
        const resultado = <T>(p: Promise<T>) =>
          p.then(
            () => ({ ok: true as const }),
            (erro: unknown) => ({ ok: false as const, erro }),
          );
        const um = resultado(papeis.mudarPapel(a.id, b.id, 'none'));
        await esperandoTrava(1);
        const dois = resultado(papeis.mudarPapel(b.id, a.id, 'none'));
        await esperandoTrava(2);
        await segurador.query('COMMIT');

        const [r1, r2] = await Promise.all([um, dois]);

        // Um rebaixa o outro; o segundo já não é admin quando chega ao lock (403) ou esbarra no
        // último admin (409). Nunca um deadlock (500).
        const falhas = [r1, r2].flatMap((r) => (r.ok ? [] : [r.erro]));
        expect([r1, r2].filter((r) => r.ok)).toHaveLength(1);
        expect(falhas).toHaveLength(1);
        expect(JSON.stringify(falhas[0], Object.getOwnPropertyNames(falhas[0]))).not.toMatch(
          /40P01|deadlock/,
        );
        const admins = await dono.query(
          "SELECT count(*)::int AS n FROM profiles WHERE role = 'admin'",
        );
        expect(admins.rows[0].n).toBe(1);
      } finally {
        await segurador.query('ROLLBACK').catch(() => undefined);
        await segurador.end();
      }
    });
  });
  describe('WR-04: o discord_id da identidade tem que ser o do perfil', () => {
    it('recusa com 409 conta_divergente quando o Supabase passa a devolver outra conta do Discord', async () => {
      const pessoa = await entrarComo(MEMBRO_ID, { username: 'fulano' });
      // Mesmo usuário do Supabase, agora com uma identidade Discord diferente (e de bootstrap).
      falsos.usuariosSupabase.set(pessoa.token, {
        tipo: 'ok',
        body: { id: pessoa.sub, identities: [{ provider: 'discord', id: BOOT_A }] },
      });
      falsos.membrosDiscord.set(BOOT_A, {
        modo: 'ok',
        roles: [CARGO_MEMBRO],
        user: { id: BOOT_A, username: 'intruso', global_name: null },
      });

      const res = await request(app.getHttpServer())
        .post('/me/sessao')
        .set('Authorization', `Bearer ${pessoa.token}`);

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ codigo: 'conta_divergente' });
      const linha = await dono.query(
        'SELECT discord_id, role, clan_member, display_name FROM profiles WHERE id = $1',
        [pessoa.id],
      );
      expect(linha.rows[0]).toMatchObject({
        discord_id: MEMBRO_ID,
        role: 'none',
        clan_member: false,
      });
      expect(linha.rows[0].display_name).not.toBe('intruso');
    });
  });
});
