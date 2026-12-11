'use client';

import { useEffect, useRef } from 'react';

type Navegar = (destino: string) => void;

// A rota já devolve só caminhos do próprio site; aqui é a segunda barreira antes de navegar (a rota
// também manda `/entrar?erro=…`, por isso não dá para usar `caminhoSeguro`).
function destinoDoSite(valor: unknown): string {
  if (typeof valor !== 'string' || !valor.startsWith('/') || valor.startsWith('//')) return '/';
  return valor.includes('\\') ? '/' : valor;
}

// Refaz a conferência e navega para o destino que a rota devolve. Chamada de novo, reaproveita a primeira
// (um só POST, mesmo com o duplo efeito do modo estrito). Falha de rede ou resposta estranha: `/`, a
// pessoa nunca fica presa na espera (T-03-42).
export function criarConferencia(fetchImpl: typeof fetch, navegar: Navegar) {
  let andamento: Promise<void> | undefined;
  return () => {
    andamento ??= (async () => {
      let destino = '/';
      try {
        const resposta = await fetchImpl('/api/sessao/conferir', { method: 'POST' });
        const corpo: unknown = await resposta.json();
        destino = destinoDoSite((corpo as { destino?: unknown } | null)?.destino);
      } catch {
        // rede ou corpo ilegível: segue para a capa
      }
      navegar(destino);
    })();
    return andamento;
  };
}

// Tela de espera do login (S5): ao montar, refaz a conferência uma vez e segue para o destino.
export function Conferindo() {
  const conferencia = useRef<ReturnType<typeof criarConferencia> | null>(null);
  useEffect(() => {
    conferencia.current ??= criarConferencia(fetch, (destino) => window.location.replace(destino));
    void conferencia.current();
  }, []);
  return null;
}
