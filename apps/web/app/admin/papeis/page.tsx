import { notFound } from 'next/navigation';
import { pessoasResponseSchema } from '@blog/shared/papeis';
import { Avatar } from '@/components/conta/avatar';
import { SeloPapel } from '@/components/conta/insignia';
import {
  DialogoGerenciar,
  MensagemResultado,
  ResultadoPainelProvider,
} from '@/components/admin/dialogo-gerenciar';
import { ErroPainel } from '@/components/admin/erro-painel';
import {
  rotuloCargoDoCla,
  rotuloPapel,
  rotuloPublicacao,
  TEXTO_ULTIMA_FALHOU,
  textoUltimaConferencia,
} from '@/lib/admin';
import { callApi, type CallApiResult } from '@/lib/api';
import { carregarAdmin } from './acesso';

// Depende da sessão: montada a cada requisição.
export const dynamic = 'force-dynamic';

const COLUNAS = ['Pessoa', 'Papel', 'Cargo do clã', 'Publicação', 'Última conferência', 'Ações'];

const CELULA = 'text-label px-4 py-2 font-normal whitespace-nowrap';

// A API recusou o token ou o papel: o painel deixa de existir para a pessoa (a 404 do clã).
function semAcesso(resposta: CallApiResult<unknown>): boolean {
  return (
    !resposta.ok && resposta.motivo === 'http' && [401, 403, 404].includes(resposta.status ?? 0)
  );
}

export default async function PessoasPage() {
  // A checagem mora na página também: o layout sozinho não protege a navegação no cliente.
  const acesso = await carregarAdmin();
  if (acesso.estado !== 'ok') return null;

  // A segunda chamada só conta os admins: com um só, o diálogo trava o rebaixamento dele (D-10).
  const opcoes = { token: acesso.token, schema: pessoasResponseSchema, prazoMs: 20_000 };
  const [lista, admins] = await Promise.all([
    callApi('/admin/pessoas', opcoes),
    callApi('/admin/pessoas?papel=admin', opcoes),
  ]);
  if (semAcesso(lista) || semAcesso(admins)) notFound();
  if (!lista.ok || !admins.ok) return <ErroPainel />;
  const unicoAdmin = admins.dados.totalFiltrado === 1;

  return (
    <section aria-labelledby="titulo-pessoas" className="flex flex-col gap-4">
      <h2 id="titulo-pessoas" className="text-heading font-sans font-bold">
        Pessoas
      </h2>
      <ResultadoPainelProvider>
        <MensagemResultado />
        <table className="w-full text-left" data-testid="painel-pessoas">
          <caption className="sr-only">Pessoas que já entraram no blog</caption>
          <thead>
            <tr className="border-border border-b">
              {COLUNAS.map((coluna) => (
                <th
                  key={coluna}
                  scope="col"
                  className="text-label text-muted-foreground px-4 py-2 font-bold"
                >
                  {coluna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lista.dados.itens.map((pessoa) => {
              const souEu = pessoa.handle === acesso.me.perfil.handle;
              return (
                <tr key={pessoa.id} data-testid="linha-pessoa" className="border-border border-b">
                  <th scope="row" className="px-4 py-2 text-left font-normal">
                    <div className="flex items-center gap-2">
                      <Avatar
                        src={pessoa.avatarUrl}
                        nome={pessoa.nome}
                        handle={pessoa.handle}
                        tamanho={32}
                        carregamento="lazy"
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="text-body font-bold [overflow-wrap:anywhere]">
                          {pessoa.nome}
                          {souEu && ' (você)'}
                        </span>
                        <span className="text-label text-muted-foreground font-normal">
                          @{pessoa.handle}
                        </span>
                      </div>
                    </div>
                  </th>
                  <td className={CELULA}>
                    {pessoa.papel === 'none' ? (
                      rotuloPapel(pessoa)
                    ) : (
                      <SeloPapel papel={pessoa.papel} />
                    )}
                  </td>
                  <td className={CELULA}>{rotuloCargoDoCla(pessoa)}</td>
                  <td className={CELULA}>{rotuloPublicacao(pessoa.publicacao)}</td>
                  <td className={CELULA}>
                    {pessoa.ultimaConferencia ? (
                      <time dateTime={pessoa.ultimaConferencia}>
                        {textoUltimaConferencia(pessoa.ultimaConferencia)}
                      </time>
                    ) : (
                      textoUltimaConferencia(null)
                    )}
                    {pessoa.ultimaFalhou && <span className="block">{TEXTO_ULTIMA_FALHOU}</span>}
                  </td>
                  <td className="px-4 py-2">
                    <DialogoGerenciar pessoa={pessoa} souEu={souEu} unicoAdmin={unicoAdmin} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </ResultadoPainelProvider>
    </section>
  );
}
