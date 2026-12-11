import type { Metadata } from 'next';
import { ReadingPage } from '@/components/reading-page';

export const metadata: Metadata = { title: 'Entrar', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface EntrarProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

// Versão mínima do tracer; a forma final (erros, botão, nota de privacidade) vem na Task 2.
export default async function EntrarPage({ searchParams }: EntrarProps) {
  const { next } = await searchParams;
  const destino = typeof next === 'string' ? next : '/';
  return (
    <ReadingPage id="titulo-entrar" title="Entrar">
      <p>
        Para ler o blog não precisa entrar. A conta serve para o clã publicar e, em breve, para todo
        mundo comentar e reagir.
      </p>
      <p>
        <a href={`/entrar/iniciar?next=${encodeURIComponent(destino)}`}>Entrar com Discord</a>
      </p>
    </ReadingPage>
  );
}
