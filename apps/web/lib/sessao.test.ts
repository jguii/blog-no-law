import { describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@blog/shared/auth';
import { resolverSessao } from './sessao';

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
});
