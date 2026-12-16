import { describe, expect, it, vi } from 'vitest';
import { criarConferencia } from './conferindo';

function respostaCom(corpo: unknown): Response {
  return new Response(JSON.stringify(corpo), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('criarConferencia', () => {
  it('navega para o destino que a rota devolve', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaCom({ destino: '/regras' }));
    const navegar = vi.fn();
    await criarConferencia(fetchImpl, navegar)();
    expect(fetchImpl).toHaveBeenCalledWith('/api/sessao/conferir', { method: 'POST' });
    expect(navegar).toHaveBeenCalledWith('/regras');
  });

  it('com a rede falhando segue para a página inicial', async () => {
    const navegar = vi.fn();
    await criarConferencia(vi.fn().mockRejectedValue(new TypeError('rede')), navegar)();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('com resposta sem destino segue para a página inicial', async () => {
    const navegar = vi.fn();
    await criarConferencia(vi.fn().mockResolvedValue(respostaCom({ x: 1 })), navegar)();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('com um destino de fora do site segue para a página inicial', async () => {
    const navegar = vi.fn();
    await criarConferencia(
      vi.fn().mockResolvedValue(respostaCom({ destino: '//evil.com' })),
      navegar,
    )();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('mantém o destino de erro do próprio site (/entrar?erro=…)', async () => {
    const navegar = vi.fn();
    await criarConferencia(
      vi.fn().mockResolvedValue(respostaCom({ destino: '/entrar?erro=falha' })),
      navegar,
    )();
    expect(navegar).toHaveBeenCalledWith('/entrar?erro=falha');
  });

  // O navegador remove tab, CR e LF antes de ler a URL: `/\t/evil.com` vira `//evil.com` (WR-12).
  it.each([
    ['tab', '/\t/evil.com'],
    ['LF', '/\n/evil.com'],
    ['CR', '/\r/evil.com'],
    ['nulo', '/\u0000/evil.com'],
    ['DEL', '/\u007f/evil.com'],
    ['barra invertida', '/\\evil.com'],
    ['controle codificado', '/%0d%0aSet-Cookie'],
    ['esquema', 'https://evil.com'],
  ])('destino com %s segue para a página inicial', async (_nome, destino) => {
    const navegar = vi.fn();
    await criarConferencia(vi.fn().mockResolvedValue(respostaCom({ destino })), navegar)();
    expect(navegar).toHaveBeenCalledWith('/');
  });

  it('montado duas vezes (modo estrito) faz um só POST', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaCom({ destino: '/' }));
    const navegar = vi.fn();
    const conferir = criarConferencia(fetchImpl, navegar);
    await Promise.all([conferir(), conferir()]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledTimes(1);
  });
});
