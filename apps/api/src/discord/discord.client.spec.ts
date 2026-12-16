import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppEnv } from '../config/env.js';
import { DiscordRestClient } from './discord.client.js';

const GUILD = '100000000000000001';
const MEMBRO = '200000000000000002';
const TOKEN = 'token-do-bot';

interface Resposta {
  status: number;
  body: unknown;
  atrasoMs?: number;
  headers?: Record<string, string>;
}

let server: Server;
let base: string;
let resposta: Resposta;
let chamadas: { url: string; authorization: string | undefined }[];

beforeAll(async () => {
  server = createServer((req, res) => {
    chamadas.push({ url: req.url ?? '', authorization: req.headers.authorization });
    const enviar = (): void => {
      res.writeHead(resposta.status, {
        'content-type': 'application/json',
        ...resposta.headers,
      });
      res.end(JSON.stringify(resposta.body));
    };
    if (resposta.atrasoMs === undefined) enviar();
    else setTimeout(enviar, resposta.atrasoMs);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

beforeEach(() => {
  chamadas = [];
  resposta = { status: 200, body: {} };
});

function criar(
  env: Partial<AppEnv> = {},
  opcoes?: { timeout: number; retries: number },
): DiscordRestClient {
  return new DiscordRestClient(
    {
      DISCORD_API_BASE: base,
      DISCORD_BOT_TOKEN: TOKEN,
      DISCORD_GUILD_ID: GUILD,
      ...env,
    } as AppEnv,
    opcoes,
  );
}

const usuario = { id: MEMBRO, username: 'fulano', global_name: 'Fulano', avatar: null };

describe('DiscordRestClient.buscarMembro', () => {
  it('200 devolve no_servidor com cargos, nick, avatar do servidor e usuário', async () => {
    resposta = {
      status: 200,
      body: { roles: ['r1', 'r2'], nick: 'apelido', avatar: 'abc', user: usuario },
    };
    const r = await criar().buscarMembro(MEMBRO);
    expect(r).toEqual({
      tipo: 'no_servidor',
      cargos: ['r1', 'r2'],
      nick: 'apelido',
      avatarServidor: 'abc',
      usuario: { id: MEMBRO, username: 'fulano', globalName: 'Fulano', avatar: null },
    });
    expect(chamadas[0]?.authorization).toBe(`Bot ${TOKEN}`);
  });

  it('404 com code 10007 (Unknown Member) vira fora', async () => {
    resposta = { status: 404, body: { message: 'Unknown Member', code: 10007 } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'fora' });
  });

  it('404 com code 10013 (Unknown User, conta apagada) também vira fora', async () => {
    resposta = { status: 404, body: { message: 'Unknown User', code: 10013 } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'fora' });
  });

  it('404 com outro code vira falha/servidor, nunca fora', async () => {
    resposta = { status: 404, body: { message: 'Unknown Guild', code: 10004 } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'servidor' });
  });

  it('401 vira falha/token e a chamada seguinte ainda leva o token', async () => {
    resposta = { status: 401, body: { message: '401: Unauthorized', code: 0 } };
    const cliente = criar();
    expect(await cliente.buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'token' });
    expect(await cliente.buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'token' });
    expect(chamadas).toHaveLength(2);
    expect(chamadas[1]?.authorization).toBe(`Bot ${TOKEN}`);
  });

  it('403 com code 50001 vira falha/acesso', async () => {
    resposta = { status: 403, body: { message: 'Missing Access', code: 50001 } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'acesso' });
  });

  it('500 repetido vira falha/servidor depois de no máximo 3 tentativas', async () => {
    resposta = { status: 500, body: { message: 'boom', code: 0 } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'servidor' });
    expect(chamadas.length).toBeGreaterThanOrEqual(1);
    expect(chamadas.length).toBeLessThanOrEqual(3);
  });

  it('200 sem user vira falha/servidor, nunca membro', async () => {
    resposta = { status: 200, body: { roles: ['r1'] } };
    expect(await criar().buscarMembro(MEMBRO)).toEqual({ tipo: 'falha', motivo: 'servidor' });
  });

  it('resposta além do prazo injetado vira falha/rede', async () => {
    resposta = { status: 200, body: { roles: [], user: usuario }, atrasoMs: 1500 };
    const r = await criar({}, { timeout: 150, retries: 0 }).buscarMembro(MEMBRO);
    expect(r).toEqual({ tipo: 'falha', motivo: 'rede' });
  });

  it('429 com Retry-After longo vira falha/limite na hora, sem dormir até o Discord liberar', async () => {
    resposta = {
      status: 429,
      headers: { 'retry-after': '120' },
      body: { message: 'You are being rate limited.', retry_after: 120, global: false },
    };
    const inicio = Date.now();
    const r = await criar().buscarMembro(MEMBRO);
    expect(r).toEqual({ tipo: 'falha', motivo: 'limite' });
    expect(Date.now() - inicio).toBeLessThan(2000);
    expect(chamadas).toHaveLength(1);
  });

  it('sem token configurado vira falha/token sem nenhuma requisição', async () => {
    const r = await criar({ DISCORD_BOT_TOKEN: undefined }).buscarMembro(MEMBRO);
    expect(r).toEqual({ tipo: 'falha', motivo: 'token' });
    expect(chamadas).toHaveLength(0);
  });
});

describe('DiscordRestClient.buscarUsuario', () => {
  it('200 devolve o usuário com global_name como globalName', async () => {
    resposta = { status: 200, body: usuario };
    expect(await criar().buscarUsuario(MEMBRO)).toEqual({
      id: MEMBRO,
      username: 'fulano',
      globalName: 'Fulano',
      avatar: null,
    });
  });

  it('404 devolve null', async () => {
    resposta = { status: 404, body: { message: 'Unknown User', code: 10013 } };
    expect(await criar().buscarUsuario(MEMBRO)).toBeNull();
  });

  it('500 devolve falha', async () => {
    resposta = { status: 500, body: { message: 'boom', code: 0 } };
    expect(await criar().buscarUsuario(MEMBRO)).toBe('falha');
  });

  it('429 com Retry-After longo devolve falha na hora, sem dormir', async () => {
    resposta = {
      status: 429,
      headers: { 'retry-after': '120' },
      body: { message: 'You are being rate limited.', retry_after: 120, global: false },
    };
    const inicio = Date.now();
    expect(await criar().buscarUsuario(MEMBRO)).toBe('falha');
    expect(Date.now() - inicio).toBeLessThan(2000);
  });
});

describe('DiscordRestClient.listarCargos', () => {
  it('prefere colors.primary_color e cai para color quando não há colors', async () => {
    resposta = {
      status: 200,
      body: [
        { id: 'r1', name: 'Novo', color: 1, colors: { primary_color: 0xabcdef }, position: 4 },
        { id: 'r2', name: 'Velho', color: 0x123456, position: 3, managed: true },
        { id: 'r3', name: 'Sem cor', position: 1 },
      ],
    };
    expect(await criar().listarCargos()).toEqual([
      { id: 'r1', name: 'Novo', colorPrimary: 0xabcdef, position: 4, managed: false },
      { id: 'r2', name: 'Velho', colorPrimary: 0x123456, position: 3, managed: true },
      { id: 'r3', name: 'Sem cor', colorPrimary: 0, position: 1, managed: false },
    ]);
    expect(chamadas[0]?.url).toContain(`/guilds/${GUILD}/roles`);
  });

  it('429 com Retry-After longo vira falha/limite na hora', async () => {
    resposta = {
      status: 429,
      headers: { 'retry-after': '120' },
      body: { message: 'You are being rate limited.', retry_after: 120, global: false },
    };
    const inicio = Date.now();
    expect(await criar().listarCargos()).toEqual({ tipo: 'falha', motivo: 'limite' });
    expect(Date.now() - inicio).toBeLessThan(2000);
  });

  it('403 vira falha com motivo acesso', async () => {
    resposta = { status: 403, body: { message: 'Missing Access', code: 50001 } };
    expect(await criar().listarCargos()).toEqual({ tipo: 'falha', motivo: 'acesso' });
  });
});
