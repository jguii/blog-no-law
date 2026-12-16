import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const createServerClient = vi.fn();
vi.mock('@supabase/ssr', () => ({
  createServerClient: (...args: unknown[]) => createServerClient(...args),
}));

import { config, proxy } from './proxy';

const getClaims = vi.fn();
type Opcoes = {
  cookieOptions: Record<string, unknown>;
  cookies: {
    getAll: () => { name: string; value: string }[];
    setAll: (lista: { name: string; value: string; options?: Record<string, unknown> }[]) => void;
  };
};

function pedido(caminho: string, cookie?: string) {
  return new NextRequest(`http://127.0.0.1:3100${caminho}`, {
    headers: cookie ? { cookie } : {},
  });
}

beforeEach(() => {
  process.env.SUPABASE_URL = 'http://127.0.0.1:54321';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_teste';
  process.env.SITE_URL = 'http://127.0.0.1:3100';
  getClaims.mockReset().mockResolvedValue({ data: { claims: { sub: 'x' } }, error: null });
  createServerClient.mockReset().mockReturnValue({ auth: { getClaims } });
});

afterEach(() => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  delete process.env.SITE_URL;
});

describe('config.matcher', () => {
  it('cobre só /entrar e /admin/*, nenhuma página pública (AUTH-04)', () => {
    expect(config.matcher).toEqual(['/entrar', '/admin/:path*']);
  });
});

describe('proxy', () => {
  it('sem cookie sb- segue sem criar cliente do Supabase', async () => {
    const resposta = await proxy(pedido('/entrar', 'outro=1'));
    expect(createServerClient).not.toHaveBeenCalled();
    expect(resposta.headers.get('x-middleware-next')).toBe('1');
  });

  it('sem configuração do login segue sem criar cliente', async () => {
    delete process.env.SUPABASE_URL;
    await proxy(pedido('/entrar', 'sb-x-auth-token=abc'));
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it('com cookie sb- cria o cliente com os cookies da requisição e chama getClaims', async () => {
    await proxy(pedido('/admin/papeis', 'sb-x-auth-token=abc; outro=1'));
    expect(createServerClient).toHaveBeenCalledTimes(1);
    const opcoes = createServerClient.mock.calls[0]?.[2] as Opcoes;
    expect(opcoes.cookies.getAll().map((c) => c.name)).toContain('sb-x-auth-token');
    expect(opcoes.cookieOptions).toMatchObject({ httpOnly: true, sameSite: 'lax', path: '/' });
    expect(getClaims).toHaveBeenCalledTimes(1);
  });

  it('grava os cookies renovados na requisição e na resposta, com as opções do helper', async () => {
    getClaims.mockImplementation(async () => {
      const opcoes = createServerClient.mock.calls[0]?.[2] as Opcoes;
      opcoes.cookies.setAll([
        { name: 'sb-x-auth-token', value: 'novo', options: { maxAge: 34560000, httpOnly: true } },
        { name: 'sb-x-auth-token.1', value: '', options: { maxAge: 0 } },
      ]);
      return { data: { claims: { sub: 'x' } }, error: null };
    });
    const requisicao = pedido('/entrar', 'sb-x-auth-token=velho');
    const resposta = await proxy(requisicao);
    expect(requisicao.cookies.get('sb-x-auth-token')?.value).toBe('novo');
    const gravado = resposta.cookies.get('sb-x-auth-token');
    expect(gravado?.value).toBe('novo');
    expect(gravado?.maxAge).toBe(34560000);
    expect(resposta.cookies.get('sb-x-auth-token.1')?.maxAge).toBe(0);
  });

  it('se o Supabase falhar a página segue mesmo assim', async () => {
    getClaims.mockRejectedValue(new Error('fora'));
    const resposta = await proxy(pedido('/entrar', 'sb-x-auth-token=abc'));
    expect(resposta.headers.get('x-middleware-next')).toBe('1');
  });
});
