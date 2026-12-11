import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { respostaMembroSchema } from '@blog/shared/membros';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { loadEnv, type AppEnv } from '../src/config/env.js';
import { iniciarExternosFalsos, type ExternosFalsos } from './support/externos-falsos.js';

// Perfil público (03-13): Postgres real como `app_api`, sem token. Cenários em
// docs/bdd/perfil.feature.md. O Discord falso só existe para provar que o perfil nunca o chama.

const GUILD_ID = '111111111111111111';
const CARGO_MEMBRO = '222222222222222222';
const CARGO_A = '600000000000000001';
const CARGO_B = '600000000000000002';

describe('GET /membros/:handle (tracer)', () => {
  let app: NestExpressApplication;
  let falsos: ExternosFalsos;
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
      BOOTSTRAP_ADMIN_DISCORD_IDS: '555000000000000001',
      DISCORD_API_BASE: falsos.discordApiBase,
    });

  let seq = 0;
  async function criarPerfil(
    handle: string,
    campos: { role?: string; clanMember?: boolean; cargos?: string[]; nome?: string } = {},
  ): Promise<string> {
    seq += 1;
    const discordId = `7000000000000${String(seq).padStart(5, '0')}`;
    const { rows } = await dono.query<{ id: string }>(
      `INSERT INTO profiles (auth_user_id, discord_id, handle, display_name, role, clan_member, discord_role_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        randomUUID(),
        discordId,
        handle,
        campos.nome ?? `Nome ${handle}`,
        campos.role ?? 'none',
        campos.clanMember ?? false,
        campos.cargos ?? [],
      ],
    );
    return rows[0]!.id;
  }

  async function criarCargo(
    id: string,
    nome: string,
    posicao: number,
    { visivel = true, gerenciado = false, cor = 0x336699 } = {},
  ): Promise<void> {
    await dono.query(
      `INSERT INTO discord_roles (id, name, color_primary, position, managed, show_badge)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, nome, cor, posicao, gerenciado, visivel],
    );
  }

  const buscar = (handle: string) => request(app.getHttpServer()).get(`/membros/${handle}`);

  beforeAll(async () => {
    falsos = await iniciarExternosFalsos(GUILD_ID);
    dono = new pg.Client({ connectionString: inject('adminDbUrl') });
    await dono.connect();
    const env = envBase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env)],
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
    await dono.query('BEGIN');
    await dono.query('SET LOCAL session_replication_role = replica');
    await dono.query('TRUNCATE role_changes, profile_handles, profiles, discord_roles CASCADE');
    await dono.query('COMMIT');
  });

  it('membro com cargo visível e oculto: perfil público só com a insígnia visível (D-18, AUTH-06)', async () => {
    await criarCargo(CARGO_A, 'Veterano', 5, { visivel: true, cor: 0xff0000 });
    await criarCargo(CARGO_B, 'Segredo', 7, { visivel: false });
    await criarPerfil('zeca', { clanMember: true, cargos: [CARGO_A, CARGO_B], nome: 'Zeca' });

    const res = await buscar('zeca');

    expect(res.status).toBe(200);
    const corpo = respostaMembroSchema.parse(res.body);
    expect(corpo).toMatchObject({
      tipo: 'perfil',
      perfil: {
        handle: 'zeca',
        nome: 'Zeca',
        papel: null,
        insignias: [{ id: CARGO_A, nome: 'Veterano', cor: 0xff0000, posicao: 5 }],
      },
    });
    // O perfil nunca consulta o Discord: só o cache do banco.
    expect(falsos.chamadasDiscord).toHaveLength(0);
  });

  // ---- Task 2: perfil oculto = inexistente, @ antigo, ordem ----

  it('usuário comum, ex-membro sem papel e @ inexistente respondem o mesmo 404 (D-19, T-03-44)', async () => {
    await criarPerfil('comum');
    await criarPerfil('exmembro', { role: 'none', clanMember: false });

    const respostas = await Promise.all([
      buscar('comum'),
      buscar('exmembro'),
      buscar('nunca_existiu'),
    ]);

    for (const res of respostas) expect(res.status).toBe(404);
    expect(respostas[0]!.text).toBe(respostas[2]!.text);
    expect(respostas[1]!.text).toBe(respostas[2]!.text);
    expect(respostas[2]!.body).toMatchObject({ codigo: 'nao_encontrado' });
  });

  it('moderador sem cargo tem perfil com papel moderator', async () => {
    await criarPerfil('moda', { role: 'moderator' });
    const res = await buscar('moda');
    expect(res.status).toBe(200);
    expect(res.body.perfil).toMatchObject({ handle: 'moda', papel: 'moderator', insignias: [] });
  });

  it('@ com maiúsculas acha o minúsculo; @ fora do padrão dá 404', async () => {
    await criarPerfil('zeca', { clanMember: true });
    expect((await buscar('ZeCa')).status).toBe(200);
    for (const ruim of ['a', 'z%C3%A9', 'a'.repeat(40)]) {
      const res = await buscar(ruim);
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ codigo: 'nao_encontrado' });
    }
  });

  it('@ antigo de perfil público devolve movido; de perfil oculto devolve 404 (D-20)', async () => {
    const publico = await criarPerfil('novo', { clanMember: true });
    const oculto = await criarPerfil('atual_oculto');
    await dono.query('INSERT INTO profile_handles (handle, profile_id) VALUES ($1, $2), ($3, $4)', [
      'antigo',
      publico,
      'antigo_oculto',
      oculto,
    ]);

    const movido = await buscar('antigo');
    expect(movido.status).toBe(200);
    expect(movido.body).toEqual({ tipo: 'movido', handle: 'novo' });

    const escondido = await buscar('antigo_oculto');
    const inexistente = await buscar('nunca_existiu');
    expect(escondido.status).toBe(404);
    expect(escondido.text).toBe(inexistente.text);
  });

  it('insígnias na ordem da posição, sem gerenciado e sem cargo que a pessoa não tem (D-15, D-16)', async () => {
    const [c2, c9, c5, cg, fora] = [
      '600000000000000012',
      '600000000000000019',
      '600000000000000015',
      '600000000000000016',
      '600000000000000017',
    ];
    await criarCargo(c2, 'Dois', 2);
    await criarCargo(c9, 'Nove', 9);
    await criarCargo(c5, 'Cinco', 5);
    await criarCargo(cg, 'Bot', 12, { gerenciado: true });
    await criarCargo(fora, 'Alheio', 20);
    await criarPerfil('zeca', { clanMember: true, cargos: [c2, c9, c5, cg] });

    const res = await buscar('zeca');
    expect(res.status).toBe(200);
    expect(res.body.perfil.insignias.map((i: { posicao: number }) => i.posicao)).toEqual([9, 5, 2]);
  });
});
