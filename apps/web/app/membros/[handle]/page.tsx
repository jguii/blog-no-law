import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Avatar } from '@/components/conta/avatar';
import { ListaInsignias, SeloPapel } from '@/components/conta/insignia';
import { NotaDono } from '@/components/conta/nota-dono';
import { BrushStroke } from '@/components/ornaments/brush-stroke';
import { Card, CardContent } from '@/components/ui/card';
import { carregar } from './carregar';

// O perfil muda com os cargos e o `@`: montado a cada requisição.
export const dynamic = 'force-dynamic';

interface PerfilProps {
  params: Promise<{ handle: string }>;
}

export async function generateMetadata({ params }: PerfilProps): Promise<Metadata> {
  const { handle } = await params;
  const resposta = await carregar(handle);
  if (resposta.tipo !== 'perfil') return {};
  const { nome, handle: atual } = resposta.perfil;
  return { title: `${nome} (@${atual})` };
}

// Mês por extenso e ano no fuso do clã: o servidor da Vercel roda em UTC (P13 da UI-SPEC).
const DESDE = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Sao_Paulo',
});

export default async function PerfilPage({ params }: PerfilProps) {
  const { handle } = await params;
  const resposta = await carregar(handle);
  // Temporário (307), não 308: o navegador guarda o 308 sem prazo, e a API deixa a pessoa voltar ao `@`
  // antigo (o handle vivo vence a tabela de antigos), o que viraria um laço de redirecionamentos (WR-09).
  if (resposta.tipo === 'movido') redirect(`/membros/@${resposta.handle}`);
  const { perfil } = resposta;

  return (
    <Card className="mx-auto max-w-190 overflow-hidden">
      <div aria-hidden="true" className="bg-brand h-1.5" />
      <CardContent className="flex flex-col gap-4">
        <article aria-labelledby="perfil-nome" className="flex flex-col gap-4">
          <header className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Avatar
              src={perfil.avatarUrl}
              nome={perfil.nome}
              handle={perfil.handle}
              tamanho={96}
              carregamento="eager"
              className="max-sm:size-20"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <h1
                className="text-display text-balance font-sans font-bold [overflow-wrap:anywhere]"
                id="perfil-nome"
                data-testid="perfil-nome"
              >
                {perfil.nome}
              </h1>
              <p className="text-label text-muted-foreground font-normal">@{perfil.handle}</p>
              {perfil.papel && <SeloPapel papel={perfil.papel} />}
            </div>
          </header>
          <BrushStroke variant="title" />
          <p className="text-body text-muted-foreground">
            No blog desde{' '}
            <time dateTime={perfil.desde}>{DESDE.format(new Date(perfil.desde))}</time>
          </p>
          <ListaInsignias insignias={perfil.insignias} />
          <NotaDono handle={perfil.handle} />
        </article>
      </CardContent>
    </Card>
  );
}
