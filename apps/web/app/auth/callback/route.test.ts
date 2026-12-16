import { beforeEach, describe, expect, it, vi } from 'vitest';

const signOut = vi.fn();
const setSession = vi.fn();
const exchangeCodeForSession = vi.fn();
const conferirSessaoNaApi = vi.fn();

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/api', () => ({ conferirSessaoNaApi }));
vi.mock('@/lib/supabase/server', () => ({
  authConfig: () => ({
    url: 'http://supabase.test',
    chave: 'k',
    siteUrl: new URL('http://site.test'),
  }),
  cookieOptionsFor: () => ({}),
  supabaseServer: async () => ({ auth: { exchangeCodeForSession, setSession, signOut } }),
}));

const { GET } = await import('./route');

const chamar = () => GET(new Request('http://site.test/auth/callback?code=abc'));

beforeEach(() => {
  vi.clearAllMocks();
  exchangeCodeForSession.mockResolvedValue({
    data: { session: { access_token: 'a', refresh_token: 'r' } },
    error: null,
  });
});

describe('GET /auth/callback: falha ao regravar a sessão (IN-09)', () => {
  it('sai da sessão local antes de mandar para /entrar?erro=falha, sem deixar o cookie da troca', async () => {
    setSession.mockResolvedValue({ error: new Error('falhou') });
    const resposta = await chamar();
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(resposta.status).toBe(302);
    expect(resposta.headers.get('location')).toBe('http://site.test/entrar?erro=falha');
    expect(conferirSessaoNaApi).not.toHaveBeenCalled();
  });

  it('uma falha do signOut não impede o redirecionamento', async () => {
    setSession.mockResolvedValue({ error: new Error('falhou') });
    signOut.mockRejectedValue(new Error('rede'));
    const resposta = await chamar();
    expect(resposta.headers.get('location')).toBe('http://site.test/entrar?erro=falha');
  });
});
