import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { sincronizacaoSchema, type Sincronizacao } from '@blog/shared/insignias';
import { ErroPainel } from '@/components/admin/erro-painel';
import { NavPainel } from '@/components/admin/nav-painel';
import { BotaoRessincronizar } from '@/components/admin/ressincronizar';
import { BrushStroke } from '@/components/ornaments/brush-stroke';
import { Card, CardContent } from '@/components/ui/card';
import { formatarDataHora } from '@/lib/admin';
import { callApi } from '@/lib/api';
import { carregarAdmin } from './acesso';

// O painel depende da sessão: montado a cada requisição.
export const dynamic = 'force-dynamic';

// O "Ressincronizar" é uma Server Action deste layout e confere todos os perfis no Discord: a rodada pode
// levar bem mais que o padrão. A Server Action usa 80 s de prazo; 90 s dão folga para responder (D-02).
export const maxDuration = 90;

// O título só existe depois de confirmar o admin: `carregarAdmin()` responde `notFound()` para o resto, e a
// 404 do clã não pode carregar o título "Papéis" (T-03-49). O `noindex` também vale por `X-Robots-Tag` (03-12).
export async function generateMetadata(): Promise<Metadata> {
  const acesso = await carregarAdmin();
  return {
    title: acesso.estado === 'ok' ? 'Papéis' : 'Painel indisponível',
    robots: { index: false, follow: false },
  };
}

// "Última conferência geral com o Discord: {data e hora}" (D-02). Se a API não responde, a linha diz que não
// deu para ler (nunca "ainda não houve", que seria um palpite).
function LegendaConferencia({ sincronizacao }: { sincronizacao: Sincronizacao | null }) {
  let conteudo: ReactNode;
  if (sincronizacao === null) {
    conteudo = 'Não deu para ler a última conferência geral agora.';
  } else if (sincronizacao.ultimaConferenciaGeral === null) {
    conteudo = 'Ainda não houve conferência geral.';
  } else {
    const quando = sincronizacao.ultimaConferenciaGeral;
    conteudo = (
      <>
        Última conferência geral com o Discord:{' '}
        <time dateTime={quando}>{formatarDataHora(quando)}</time>
      </>
    );
  }
  return <p className="text-label text-muted-foreground font-normal">{conteudo}</p>;
}

export default async function PapeisLayout({ children }: { children: ReactNode }) {
  const acesso = await carregarAdmin();
  // Sem confirmar o papel não há como saber se a pessoa é admin: só a frase de erro, nunca o painel.
  if (acesso.estado !== 'ok') {
    return (
      <Card className="mx-auto max-w-190 overflow-hidden">
        <div aria-hidden="true" className="bg-brand h-1.5" />
        <CardContent className="flex flex-col gap-4">
          <h1 className="text-display text-balance">Painel indisponível</h1>
          <ErroPainel />
        </CardContent>
      </Card>
    );
  }

  const resposta = await callApi('/admin/sincronizacao', {
    token: acesso.token,
    schema: sincronizacaoSchema,
    prazoMs: 20_000,
  });
  const sincronizacao = resposta.ok ? resposta.dados : null;

  return (
    <Card className="mx-auto max-w-288 overflow-hidden">
      <div aria-hidden="true" className="bg-brand h-1.5" />
      <CardContent className="flex flex-col gap-8">
        <header>
          <h1 className="text-display text-balance">Papéis</h1>
          <BrushStroke variant="title" className="mt-2 mb-6" />
          <p className="text-body text-muted-foreground">
            Quem pode publicar e moderar o blog. Membro vem do cargo no Discord; moderador e admin
            são dados aqui.
          </p>
        </header>
        <BotaoRessincronizar legenda={<LegendaConferencia sincronizacao={sincronizacao} />} />
        <NavPainel />
        {children}
      </CardContent>
    </Card>
  );
}
