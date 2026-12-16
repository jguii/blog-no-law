import { notFound } from 'next/navigation';
import { insigniasResponseSchema } from '@blog/shared/insignias';
import { ErroPainel } from '@/components/admin/erro-painel';
import { FormInsignias } from '@/components/admin/form-insignias';
import { formatarDataHora } from '@/lib/admin';
import { callApi } from '@/lib/api';
import { carregarAdmin, semAcesso } from '../acesso';

// Depende da sessão e dos cargos lidos do Discord: montada a cada requisição.
export const dynamic = 'force-dynamic';

export default async function InsigniasPage() {
  // A checagem mora na página também: o layout sozinho não protege a navegação no cliente.
  const acesso = await carregarAdmin();
  if (acesso.estado !== 'ok') return null;

  const resposta = await callApi('/admin/insignias', {
    token: acesso.token,
    schema: insigniasResponseSchema,
    prazoMs: 20_000,
  });
  if (semAcesso(resposta)) notFound();
  if (!resposta.ok) return <ErroPainel href="/admin/papeis/insignias" />;
  const { cargos, lidosEm } = resposta.dados;

  return (
    <section aria-labelledby="titulo-insignias" className="flex flex-col gap-4">
      <h2 id="titulo-insignias" className="text-heading font-sans font-bold">
        Insígnias do Discord
      </h2>
      <p className="text-body">
        Escolha quais cargos do Discord aparecem como insígnia nos perfis. A ordem é a do servidor,
        e cargos novos começam ocultos.
      </p>
      {lidosEm !== null && (
        <p className="text-label text-muted-foreground font-normal">
          Cargos lidos do Discord em <time dateTime={lidosEm}>{formatarDataHora(lidosEm)}</time>
        </p>
      )}
      <FormInsignias cargos={cargos} />
    </section>
  );
}
