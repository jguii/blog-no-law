import { beforeEach, describe, expect, it, vi } from 'vitest';

let impl: (bruto: string) => Promise<unknown> = async () => ({});
const chamadas: string[] = [];
vi.mock('./carregar', () => ({
  carregar: (bruto: string) => {
    chamadas.push(bruto);
    return impl(bruto);
  },
}));

const { default: PerfilLayout } = await import('./layout');

beforeEach(() => {
  chamadas.length = 0;
  impl = async () => ({});
});

describe('layout /membros/@handle', () => {
  it('espera o perfil antes de devolver o conteúdo (404 sai com o status certo)', async () => {
    const filho = 'filho';
    const resultado = await PerfilLayout({
      children: filho,
      params: Promise.resolve({ handle: '%40zeca' }),
    });
    expect(chamadas).toEqual(['%40zeca']);
    expect(resultado).toBe(filho);
  });

  it('propaga o notFound do carregamento', async () => {
    impl = async () => {
      throw new Error('NEXT_NOT_FOUND');
    };
    await expect(
      PerfilLayout({ children: null, params: Promise.resolve({ handle: '%40x' }) }),
    ).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
