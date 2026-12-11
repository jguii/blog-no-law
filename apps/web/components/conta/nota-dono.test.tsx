import { describe, expect, it } from 'vitest';
import type { SessaoWeb } from '@/lib/sessao';
import { ehDono } from './nota-dono';

const confirmada = (handle: string) =>
  ({ estado: 'logado', confirmada: true, me: { perfil: { handle } } }) as unknown as SessaoWeb;

describe('ehDono', () => {
  it('só a sessão confirmada com o mesmo @ é dona', () => {
    expect(ehDono(confirmada('zeca'), 'zeca')).toBe(true);
    expect(ehDono(confirmada('outro'), 'zeca')).toBe(false);
  });

  it('desconhecida, deslogada ou não confirmada nunca é dona', () => {
    expect(ehDono(null, 'zeca')).toBe(false);
    expect(ehDono({ estado: 'deslogado' }, 'zeca')).toBe(false);
    expect(
      ehDono(
        { estado: 'logado', confirmada: false, nome: 'Z', avatarUrl: null, handle: 'zeca' },
        'zeca',
      ),
    ).toBe(false);
  });
});
