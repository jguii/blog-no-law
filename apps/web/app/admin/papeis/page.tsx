import { notFound } from 'next/navigation';
import { pessoasResponseSchema, type Pessoa } from '@blog/shared/papeis';
import { Avatar } from '@/components/conta/avatar';
import { SeloPapel } from '@/components/conta/insignia';
import {
  DialogoGerenciar,
  MensagemResultado,
  ResultadoPainelProvider,
} from '@/components/admin/dialogo-gerenciar';
import { callApi } from '@/lib/api';
import { carregarAdmin } from './acesso';

// Depende da sessão: montada a cada requisição.
export const dynamic = 'force-dynamic';

const COLUNAS = ['Pessoa', 'Papel', 'Cargo do clã', 'Publicação', 'Última conferência', 'Ações'];

const DATA_HORA = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Sao_Paulo',
});

function papelDe(pessoa: Pessoa): string {
  return pessoa.membro ? 'Membro' : 'Usuário comum';
}

function cargoDoCla(pessoa: Pessoa): string {
  if (!pessoa.conferido) return 'Ainda não conferido';
  return pessoa.membro ? 'Tem' : 'Não tem';
}

const PUBLICACAO = { liberada: 'Liberada', bloqueada: 'Bloqueada', sem_permissao: 'Sem permissão' };

export default async function PessoasPage() {
  // A checagem mora na página também: o layout sozinho não protege a navegação no cliente.
  const acesso = await carregarAdmin();
  if (acesso.estado !== 'ok') return null;

  const resposta = await callApi('/admin/pessoas', {
    token: acesso.token,
    schema: pessoasResponseSchema,
    prazoMs: 20_000,
  });
  if (!resposta.ok) {
    if (resposta.motivo === 'http' && [401, 403, 404].includes(resposta.status ?? 0)) notFound();
    return <p role="status">Painel indisponível.</p>;
  }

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
            {resposta.dados.itens.map((pessoa) => (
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
                        {pessoa.handle === acesso.me.perfil.handle && ' (você)'}
                      </span>
                      <span className="text-label text-muted-foreground font-normal">
                        @{pessoa.handle}
                      </span>
                    </div>
                  </div>
                </th>
                <td className="text-label px-4 py-2 font-normal whitespace-nowrap">
                  {pessoa.papel === 'none' ? papelDe(pessoa) : <SeloPapel papel={pessoa.papel} />}
                </td>
                <td className="text-label px-4 py-2 font-normal whitespace-nowrap">
                  {cargoDoCla(pessoa)}
                </td>
                <td className="text-label px-4 py-2 font-normal whitespace-nowrap">
                  {PUBLICACAO[pessoa.publicacao]}
                </td>
                <td className="text-label px-4 py-2 font-normal whitespace-nowrap">
                  {pessoa.ultimaConferencia ? (
                    <time dateTime={pessoa.ultimaConferencia}>
                      {DATA_HORA.format(new Date(pessoa.ultimaConferencia))}
                    </time>
                  ) : (
                    'Nunca'
                  )}
                </td>
                <td className="px-4 py-2">
                  <DialogoGerenciar
                    pessoa={pessoa}
                    souEu={pessoa.handle === acesso.me.perfil.handle}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResultadoPainelProvider>
    </section>
  );
}
