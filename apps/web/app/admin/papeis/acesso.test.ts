import { describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@blog/shared/auth';
import type { CallApiResult } from '@/lib/api';
import { decidirAcesso } from './acesso';

vi.mock('next/navigation', () => ({ notFound: vi.fn() }));

const ME: MeResponse = {
  perfil: { handle: 'ana', nome: 'Ana', avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png' },
  papel: 'admin',
  membro: true,
  podePublicar: true,
  temPerfilPublico: true,
};

const ok = (me: MeResponse): CallApiResult<MeResponse> => ({ ok: true, status: 200, dados: me });

describe('decidirAcesso (D-13, D-14): só admin confirmado pela API vê o painel', () => {
  it('200 com papel admin libera e devolve o token e o perfil', () => {
    expect(decidirAcesso(ok(ME), 'tok')).toEqual({ estado: 'ok', token: 'tok', me: ME });
  });

  it.each(['moderator', 'none'] as const)('200 com papel %s é negado', (papel) => {
    expect(decidirAcesso(ok({ ...ME, papel }), 'tok')).toEqual({ estado: 'negado' });
  });

  it.each([401, 403, 404])('%s da API é negado (a página vira a 404 do clã)', (status) => {
    expect(decidirAcesso({ ok: false, motivo: 'http', status }, 'tok')).toEqual({
      estado: 'negado',
    });
  });

  it.each([
    { ok: false, motivo: 'prazo' },
    { ok: false, motivo: 'rede' },
    { ok: false, motivo: 'config' },
    { ok: false, motivo: 'invalido', status: 200 },
    { ok: false, motivo: 'http', status: 500 },
    { ok: false, motivo: 'http', status: 503 },
    { ok: false, motivo: 'http', status: 429 },
  ] as const)('%o é indisponível, nunca "ok" nem "negado" por engano', (resultado) => {
    expect(decidirAcesso(resultado, 'tok')).toEqual({ estado: 'indisponivel' });
  });
});
