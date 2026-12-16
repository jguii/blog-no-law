import { describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@blog/shared/auth';
import {
  conviteDoDiscord,
  criarCarregadorSessao,
  resolverSessao,
  sessaoWebSchema,
  tipoDeAviso,
} from './sessao';

const ME: MeResponse = {
  perfil: {
    handle: 'maria',
    nome: 'Maria',
    avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
  },
  papel: 'none',
  membro: true,
  podePublicar: true,
  temPerfilPublico: true,
};

describe('resolverSessao', () => {
  it('sem sessão válida é deslogado e nem chama a API', async () => {
    const buscarMe = vi.fn();
    const conferir = vi.fn();
    const r = await resolverSessao({ sessao: null, buscarMe, conferir, conta: null });
    expect(r).toEqual({ estado: 'deslogado' });
    expect(buscarMe).not.toHaveBeenCalled();
  });

  it('com GET /me 200 é logado confirmado com o me', async () => {
    const buscarMe = vi.fn().mockResolvedValue({ ok: true, status: 200, dados: ME });
    const conferir = vi.fn();
    const r = await resolverSessao({
      sessao: { sub: 'u1', token: 't' },
      buscarMe,
      conferir,
      conta: null,
    });
    expect(r).toEqual({ estado: 'logado', confirmada: true, me: ME });
    expect(buscarMe).toHaveBeenCalledWith('t');
    expect(conferir).not.toHaveBeenCalled();
  });

  const sessao = { sub: 'u1', token: 't' };
  const conta = {
    nome: 'Maria da Conta',
    avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
    handle: 'maria',
  };
  const falhas = [
    ['prazo', { ok: false, motivo: 'prazo' }],
    ['rede', { ok: false, motivo: 'rede' }],
    ['5xx', { ok: false, motivo: 'http', status: 503 }],
  ] as const;

  for (const [nome, resultado] of falhas) {
    it(`GET /me com ${nome} e sessão válida é logado não confirmado, com a conta do cookie (D-30)`, async () => {
      const r = await resolverSessao({
        sessao,
        buscarMe: vi.fn().mockResolvedValue(resultado),
        conferir: vi.fn(),
        conta,
      });
      expect(r).toEqual({
        estado: 'logado',
        confirmada: false,
        nome: conta.nome,
        avatarUrl: conta.avatarUrl,
        handle: 'maria',
      });
    });
  }

  it('sem o cookie nl_conta o não confirmado se chama "Sua conta", sem avatar nem handle', async () => {
    const r = await resolverSessao({
      sessao,
      buscarMe: vi.fn().mockResolvedValue({ ok: false, motivo: 'prazo' }),
      conferir: vi.fn(),
      conta: null,
    });
    expect(r).toEqual({
      estado: 'logado',
      confirmada: false,
      nome: 'Sua conta',
      avatarUrl: null,
      handle: null,
    });
  });

  it('GET /me 401 é deslogado', async () => {
    const r = await resolverSessao({
      sessao,
      buscarMe: vi.fn().mockResolvedValue({ ok: false, motivo: 'http', status: 401 }),
      conferir: vi.fn(),
      conta,
    });
    expect(r).toEqual({ estado: 'deslogado' });
  });

  it('GET /me 404 sem_perfil confere uma vez e, com 200, é logado confirmado', async () => {
    const conferir = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      dados: { ...ME, primeiroLogin: true, conferencia: 'ok' },
    });
    const r = await resolverSessao({
      sessao,
      buscarMe: vi
        .fn()
        .mockResolvedValue({ ok: false, motivo: 'http', status: 404, codigo: 'sem_perfil' }),
      conferir,
      conta: null,
    });
    expect(conferir).toHaveBeenCalledTimes(1);
    expect(conferir).toHaveBeenCalledWith('t');
    expect(r).toEqual({ estado: 'logado', confirmada: true, me: ME });
  });

  it('GET /me 404 sem_perfil com a conferência falhando é não confirmado', async () => {
    const r = await resolverSessao({
      sessao,
      buscarMe: vi
        .fn()
        .mockResolvedValue({ ok: false, motivo: 'http', status: 404, codigo: 'sem_perfil' }),
      conferir: vi.fn().mockResolvedValue({ ok: false, motivo: 'prazo' }),
      conta,
    });
    expect(r).toMatchObject({ estado: 'logado', confirmada: false, nome: conta.nome });
  });
});

describe('sessaoWebSchema', () => {
  it('rejeita um logado não confirmado com papel e um estado desconhecido', () => {
    expect(sessaoWebSchema.safeParse({ estado: 'talvez' }).success).toBe(false);
    expect(sessaoWebSchema.safeParse({ estado: 'logado', confirmada: true }).success).toBe(false);
    expect(sessaoWebSchema.safeParse({ estado: 'logado', confirmada: false }).success).toBe(false);
  });

  it('não deixa papel passar pelo ramo não confirmado', () => {
    const r = sessaoWebSchema.safeParse({
      estado: 'logado',
      confirmada: false,
      nome: 'X',
      avatarUrl: null,
      handle: null,
      papel: 'admin',
    });
    expect(r.success && 'papel' in r.data).toBe(false);
  });
});

describe('sessaoWebSchema: aviso de uso único (D-23)', () => {
  it('deixa o aviso passar com o tipo e o convite', () => {
    const r = sessaoWebSchema.safeParse({
      estado: 'deslogado',
      aviso: { tipo: 'membro', convite: null },
    });
    expect(r).toEqual({
      success: true,
      data: { estado: 'deslogado', aviso: { tipo: 'membro', convite: null } },
    });
  });

  it('descarta aviso com tipo desconhecido sem derrubar a sessão (T-03-39)', () => {
    const r = sessaoWebSchema.safeParse({
      estado: 'deslogado',
      aviso: { tipo: '<img src=x onerror=alert(1)>', convite: null },
    });
    expect(r).toEqual({ success: true, data: { estado: 'deslogado' } });
  });
});

describe('tipoDeAviso', () => {
  it('aceita só os tipos da lista fechada', () => {
    expect(tipoDeAviso('membro')).toBe('membro');
    expect(tipoDeAviso('saiu')).toBe('saiu');
    expect(tipoDeAviso('qualquer coisa')).toBeNull();
    expect(tipoDeAviso('')).toBeNull();
    expect(tipoDeAviso(undefined)).toBeNull();
  });
});

describe('conviteDoDiscord (T-03-40)', () => {
  it('aceita só convites https do próprio Discord', () => {
    expect(conviteDoDiscord('https://discord.gg/abc123')).toBe('https://discord.gg/abc123');
    expect(conviteDoDiscord('https://discord.com/invite/abc123')).toBe(
      'https://discord.com/invite/abc123',
    );
  });

  it('qualquer outra coisa vira null', () => {
    for (const ruim of [
      undefined,
      null,
      '',
      'http://discord.gg/abc',
      'https://discord.gg/',
      'https://discord.gg.evil.com/abc',
      'https://evil.com/https://discord.gg/abc',
      'javascript:alert(1)',
      'https://discord.gg/abc" onclick="x',
      'https://discord.gg/a b',
    ]) {
      expect(conviteDoDiscord(ruim), String(ruim)).toBeNull();
    }
  });

  it('o schema também descarta convite inválido que chegue pelo corpo', () => {
    const r = sessaoWebSchema.safeParse({
      estado: 'deslogado',
      aviso: { tipo: 'nao-membro', convite: 'https://evil.com/x' },
    });
    expect(r).toEqual({
      success: true,
      data: { estado: 'deslogado', aviso: { tipo: 'nao-membro', convite: null } },
    });
  });
});

describe('criarCarregadorSessao (D-22, WR-11)', () => {
  const json = (corpo: unknown, status = 200) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { 'content-type': 'application/json' },
    });

  it('guarda o sucesso: várias leituras fazem uma só chamada', async () => {
    const fetchImpl = vi
      .fn()
      .mockImplementation(() => Promise.resolve(json({ estado: 'deslogado' })));
    const carregar = criarCarregadorSessao(fetchImpl);
    const [a, b] = await Promise.all([carregar(), carregar()]);
    expect(await carregar()).toEqual({ estado: 'deslogado' });
    expect(a).toEqual({ estado: 'deslogado' });
    expect(b).toEqual({ estado: 'deslogado' });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith('/api/sessao', { cache: 'no-store' });
  });

  it.each([
    ['erro de rede', () => Promise.reject(new TypeError('rede'))],
    ['500 da rota', () => Promise.resolve(json({ erro: 'x' }, 500))],
    ['corpo que não é JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
    ['corpo fora do contrato', () => Promise.resolve(json({ estado: 'qualquer' }))],
  ])(
    '%s não fica guardado: devolve null e a próxima leitura tenta de novo',
    async (_nome, falha) => {
      const fetchImpl = vi
        .fn()
        .mockImplementationOnce(falha)
        .mockImplementation(() => Promise.resolve(json({ estado: 'deslogado' })));
      const carregar = criarCarregadorSessao(fetchImpl);
      expect(await carregar()).toBeNull();
      expect(await carregar()).toEqual({ estado: 'deslogado' });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    },
  );
});
