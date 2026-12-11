import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const callApi = vi.fn();
const notFound = vi.fn(() => {
  throw new Error('NOT_FOUND');
});
const permanentRedirect = vi.fn((destino: string) => {
  throw new Error(`REDIRECT:${destino}`);
});

vi.mock('next/navigation', () => ({ notFound, permanentRedirect }));
vi.mock('@/lib/api', () => ({ callApi }));

const { default: PerfilPage, generateMetadata } = await import('./page');

const perfil = {
  handle: 'zeca',
  nome: 'Zeca',
  avatarUrl: 'https://cdn.discordapp.com/embed/avatars/1.png',
  papel: null,
  desde: '2026-12-01T10:00:00.000Z',
  insignias: [{ id: '600000000000000001', nome: 'Veterano', cor: 0xff0000, posicao: 5 }],
};

const params = (handle: string) => ({ params: Promise.resolve({ handle }) });

beforeEach(() => {
  callApi.mockReset();
  notFound.mockClear();
  permanentRedirect.mockClear();
});

describe('página /membros/@handle', () => {
  it('sem o @ na frente é 404 sem chamar a API', async () => {
    await expect(PerfilPage(params('zeca'))).rejects.toThrow('NOT_FOUND');
    expect(callApi).not.toHaveBeenCalled();
  });

  it('mostra o nome, o @ e as insígnias', async () => {
    callApi.mockResolvedValue({ ok: true, status: 200, dados: { tipo: 'perfil', perfil } });
    const html = renderToStaticMarkup(await PerfilPage(params('%40zeca')));
    expect(html).toContain('data-testid="perfil-nome"');
    expect(html).toContain('Zeca');
    expect(html).toContain('@zeca');
    expect(html).toContain('Veterano');
    expect(callApi).toHaveBeenCalledWith('/membros/zeca', expect.anything());
  });

  it('@ antigo redireciona de forma permanente para o atual', async () => {
    callApi.mockResolvedValue({
      ok: true,
      status: 200,
      dados: { tipo: 'movido', handle: 'atual' },
    });
    await expect(PerfilPage(params('%40antigo'))).rejects.toThrow('REDIRECT:/membros/@atual');
    expect(permanentRedirect).toHaveBeenCalledWith('/membros/@atual');
  });

  it('404 da API vira a 404 do clã', async () => {
    callApi.mockResolvedValue({ ok: false, motivo: 'http', status: 404, codigo: 'nao_encontrado' });
    await expect(PerfilPage(params('%40fulano'))).rejects.toThrow('NOT_FOUND');
  });

  it('API fora vira erro, não 404', async () => {
    callApi.mockResolvedValue({ ok: false, motivo: 'rede' });
    await expect(PerfilPage(params('%40zeca'))).rejects.toThrow('Perfil indisponível');
    expect(notFound).not.toHaveBeenCalled();
  });

  it('o título da aba é "{nome} (@{handle})"', async () => {
    callApi.mockResolvedValue({ ok: true, status: 200, dados: { tipo: 'perfil', perfil } });
    expect(await generateMetadata(params('%40zeca'))).toEqual({ title: 'Zeca (@zeca)' });
  });
});
