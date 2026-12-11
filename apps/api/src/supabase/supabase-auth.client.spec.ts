import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppEnv } from '../config/env.js';
import { SupabaseAuthHttpClient } from './supabase-auth.client.js';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const OUTRO_ID = '22222222-2222-4222-8222-222222222222';
const DISCORD_ID = '300000000000000003';
const CHAVE = 'sb_publishable_teste';

interface Resposta {
  status: number;
  body: unknown;
  raw?: string;
  atrasoMs?: number;
}

let server: Server;
let base: string;
let resposta: Resposta;
let chamadas: IncomingMessage['headers'][];

beforeAll(async () => {
  server = createServer((req, res) => {
    chamadas.push(req.headers);
    const enviar = (): void => {
      res.writeHead(resposta.status, { 'content-type': 'application/json' });
      res.end(resposta.raw ?? JSON.stringify(resposta.body));
    };
    if (resposta.atrasoMs === undefined) enviar();
    else setTimeout(enviar, resposta.atrasoMs);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  chamadas = [];
  resposta = { status: 200, body: {} };
});

function criar(prazoMs?: number): SupabaseAuthHttpClient {
  const env = { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: CHAVE } as AppEnv;
  return new SupabaseAuthHttpClient(env, prazoMs === undefined ? undefined : { timeout: prazoMs });
}

const comDiscord = (id: string, discordId = DISCORD_ID) => ({
  id,
  identities: [{ provider: 'discord', id: discordId }],
});

describe('SupabaseAuthHttpClient.buscarIdentidade', () => {
  it('manda Authorization e apikey e devolve ok com a identidade discord', async () => {
    resposta = { status: 200, body: comDiscord(USER_ID) };
    const r = await criar().buscarIdentidade('tok');
    expect(r).toEqual({ tipo: 'ok', authUserId: USER_ID, discordId: DISCORD_ID });
    expect(chamadas[0]?.authorization).toBe('Bearer tok');
    expect(chamadas[0]?.apikey).toBe(CHAVE);
  });

  it('usuário sem identidade discord vira sem_discord', async () => {
    resposta = {
      status: 200,
      body: { id: USER_ID, identities: [{ provider: 'email', id: DISCORD_ID }] },
    };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'sem_discord' });
  });

  it('identidade discord com id fora do padrão snowflake vira sem_discord', async () => {
    resposta = { status: 200, body: comDiscord(USER_ID, 'nao-e-snowflake') };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'sem_discord' });
  });

  it('401 vira invalido', async () => {
    resposta = { status: 401, body: {} };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'invalido' });
  });

  it('500 vira falha', async () => {
    resposta = { status: 500, body: {} };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'falha' });
  });

  it('corpo fora do schema vira falha', async () => {
    resposta = { status: 200, body: { id: 'nao-uuid', identities: [] } };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'falha' });
  });

  it('corpo que não é JSON vira falha', async () => {
    resposta = { status: 200, body: null, raw: '<html>' };
    expect(await criar().buscarIdentidade('tok')).toEqual({ tipo: 'falha' });
  });

  it('atraso acima do prazo injetado vira falha', async () => {
    resposta = { status: 200, body: comDiscord(USER_ID), atrasoMs: 800 };
    expect(await criar(150).buscarIdentidade('tok')).toEqual({ tipo: 'falha' });
  });

  it('sem URL ou chave configuradas vira falha sem requisição', async () => {
    const cliente = new SupabaseAuthHttpClient({ SUPABASE_URL: base } as AppEnv);
    expect(await cliente.buscarIdentidade('tok')).toEqual({ tipo: 'falha' });
    expect(chamadas).toHaveLength(0);
  });
});

describe('comparação do id do usuário com o sub (SEC-01)', () => {
  it('o cliente devolve o id do usuário para o serviço comparar com o sub', async () => {
    resposta = { status: 200, body: comDiscord(OUTRO_ID) };
    const r = await criar().buscarIdentidade('tok');
    expect(r).toEqual({ tipo: 'ok', authUserId: OUTRO_ID, discordId: DISCORD_ID });
  });
});
