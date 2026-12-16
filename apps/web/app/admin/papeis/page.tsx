import { notFound, redirect } from 'next/navigation';
import { pessoasResponseSchema } from '@blog/shared/papeis';
import { MensagemResultado, ResultadoPainelProvider } from '@/components/admin/dialogo-gerenciar';
import { ErroPainel } from '@/components/admin/erro-painel';
import {
  CartoesPessoas,
  ContagemPessoas,
  CamposDoFiltro,
  PaginacaoPessoas,
  SemResultado,
  TabelaPessoas,
} from '@/components/admin/lista-pessoas';
import { hrefPessoas, lerFiltros, queryPessoas } from '@/lib/admin';
import { callApi, type CallApiResult } from '@/lib/api';
import { carregarAdmin } from './acesso';

// Depende da sessão e da URL (`?q=&papel=&pagina=`): montada a cada requisição.
export const dynamic = 'force-dynamic';

// A API recusou o token ou o papel: o painel deixa de existir para a pessoa (a 404 do clã).
function semAcesso(resposta: CallApiResult<unknown>): boolean {
  return (
    !resposta.ok && resposta.motivo === 'http' && [401, 403, 404].includes(resposta.status ?? 0)
  );
}

type PessoasPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function PessoasPage({ searchParams }: PessoasPageProps) {
  // A checagem mora na página também: o layout sozinho não protege a navegação no cliente.
  const acesso = await carregarAdmin();
  if (acesso.estado !== 'ok') return null;

  // Os filtros da URL passam pelo contrato antes de ir para a API (T-03-72): o que não vale volta ao padrão.
  const filtros = lerFiltros(await searchParams);

  // A segunda chamada só conta os admins: com um só, o diálogo trava o rebaixamento dele (D-10).
  const opcoes = { token: acesso.token, schema: pessoasResponseSchema, prazoMs: 20_000 };
  const [lista, admins] = await Promise.all([
    callApi(`/admin/pessoas${queryPessoas(filtros)}`, opcoes),
    callApi('/admin/pessoas?papel=admin', opcoes),
  ]);
  if (semAcesso(lista) || semAcesso(admins)) notFound();
  if (!lista.ok || !admins.ok) return <ErroPainel />;
  const unicoAdmin = admins.dados.totalFiltrado === 1;
  const { itens, total, totalFiltrado, paginas } = lista.dados;

  // Página além da última (URL antiga ou editada à mão): vai para a última em vez de mostrar uma lista vazia.
  if (itens.length === 0 && totalFiltrado > 0) redirect(hrefPessoas(filtros, paginas));

  return (
    <section aria-labelledby="titulo-pessoas" className="flex flex-col gap-4">
      <h2 id="titulo-pessoas" className="text-heading font-sans font-bold">
        Pessoas
      </h2>
      {/* GET para a própria rota: sem JavaScript o navegador monta `?q=&papel=`. A chave refaz os campos quando a
          URL muda (ex.: "limpe a busca"), porque `defaultValue` não se atualiza sozinho. */}
      <form
        key={`${filtros.q}|${filtros.papel}`}
        method="get"
        role="search"
        aria-label="Filtrar pessoas"
      >
        <CamposDoFiltro filtros={filtros} />
      </form>
      <ContagemPessoas totalFiltrado={totalFiltrado} total={total} />
      <ResultadoPainelProvider>
        <MensagemResultado />
        {totalFiltrado === 0 ? (
          <SemResultado filtros={filtros} />
        ) : (
          <>
            <TabelaPessoas
              pessoas={itens}
              euHandle={acesso.me.perfil.handle}
              unicoAdmin={unicoAdmin}
            />
            <CartoesPessoas
              pessoas={itens}
              euHandle={acesso.me.perfil.handle}
              unicoAdmin={unicoAdmin}
            />
          </>
        )}
      </ResultadoPainelProvider>
      <PaginacaoPessoas filtros={filtros} paginas={paginas} />
    </section>
  );
}
