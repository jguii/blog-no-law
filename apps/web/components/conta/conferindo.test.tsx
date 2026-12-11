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

  it('montado duas vezes (modo estrito) faz um só POST', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respostaCom({ destino: '/' }));
    const navegar = vi.fn();
    const conferir = criarConferencia(fetchImpl, navegar);
    await Promise.all([conferir(), conferir()]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledTimes(1);
  });
});
