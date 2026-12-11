'use client';

import { useEffect, useRef } from 'react';

type Navegar = (destino: string) => void;

// Chama a rota que refaz a conferência e navega para o destino que ela devolve.
export function criarConferencia(fetchImpl: typeof fetch, navegar: Navegar) {
  return async () => {
    const resposta = await fetchImpl('/api/sessao/conferir', { method: 'POST' });
    const corpo = (await resposta.json()) as { destino: string };
    navegar(corpo.destino);
  };
}

// Tela de espera do login (S5): ao montar, refaz a conferência uma vez e segue para o destino.
export function Conferindo() {
  const iniciou = useRef(false);
  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    void criarConferencia(fetch, (destino) => window.location.replace(destino))();
  }, []);
  return null;
}
