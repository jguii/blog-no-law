import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { respostaMembroSchema, type PerfilPublico } from '@blog/shared/membros';
import { Card, CardContent } from '@/components/ui/card';
import { callApi } from '@/lib/api';

// O perfil muda com os cargos e o `@`: montado a cada requisição.
export const dynamic = 'force-dynamic';

interface PerfilProps {
  params: Promise<{ handle: string }>;
}

// `/membros/@zeca` chega como `%40zeca`. Sem o `@` na frente a URL não é de perfil.
function handleDaUrl(bruto: string): string | null {
  let texto: string;
  try {
    texto = decodeURIComponent(bruto);
  } catch {
    return null;
  }
  return texto.startsWith('@') ? texto.slice(1) : null;
}

async function carregar(bruto: string) {
  const handle = handleDaUrl(bruto);
  if (handle === null) notFound();
  const resultado = await callApi(`/membros/${encodeURIComponent(handle)}`, {
    schema: respostaMembroSchema,
  });
  if (!resultado.ok) {
    if (resultado.motivo === 'http' && resultado.status === 404) notFound();
    throw new Error('Perfil indisponível');
  }
  return resultado.dados;
}

export async function generateMetadata({ params }: PerfilProps): Promise<Metadata> {
  const { handle } = await params;
  const resposta = await carregar(handle);
  if (resposta.tipo !== 'perfil') return {};
  const { nome, handle: atual } = resposta.perfil;
  return { title: `${nome} (@${atual})` };
}

function Insignias({ insignias }: { insignias: PerfilPublico['insignias'] }) {
  return (
    <ul className="flex flex-wrap gap-2" data-testid="perfil-insignias">
      {insignias.map((i) => (
        <li key={i.id} className="text-label">
          {i.nome}
        </li>
      ))}
    </ul>
  );
}

export default async function PerfilPage({ params }: PerfilProps) {
  const { handle } = await params;
  const resposta = await carregar(handle);
  if (resposta.tipo === 'movido') permanentRedirect(`/membros/@${resposta.handle}`);
  const { perfil } = resposta;

  return (
    <Card className="mx-auto max-w-190">
      <CardContent className="flex flex-col gap-4">
        <article className="flex flex-col gap-4">
          <h1 className="text-display text-balance" id="perfil-nome" data-testid="perfil-nome">
            {perfil.nome}
          </h1>
          <p className="text-body text-muted-foreground">@{perfil.handle}</p>
          {perfil.insignias.length > 0 && <Insignias insignias={perfil.insignias} />}
        </article>
      </CardContent>
    </Card>
  );
}
