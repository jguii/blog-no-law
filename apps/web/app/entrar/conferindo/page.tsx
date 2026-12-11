import type { Metadata } from 'next';
import { Conferindo } from '@/components/conta/conferindo';
import { DragonMark } from '@/components/dragon-mark';
import { ReadingPage } from '@/components/reading-page';

export const metadata: Metadata = { title: 'Entrando…', robots: { index: false, follow: false } };

// A tela é a mesma para todo mundo; quem decide o destino é a rota de conferência.
export const dynamic = 'force-dynamic';

// Tela de espera da conferência (S5): a API pode estar acordando e a primeira chamada leva até um minuto.
export default function ConferindoPage() {
  return (
    <ReadingPage id="titulo-conferindo" title="Entrando…">
      <DragonMark size={44} className="motion-safe:animate-[spin_2s_linear_infinite]" />
      <p role="status">
        Conferindo os seus cargos no Discord. Se o servidor estiver acordando, pode levar até um
        minuto.
      </p>
      <Conferindo />
    </ReadingPage>
  );
}
