import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { historicoResponseSchema } from '@blog/shared/papeis';
import { ErroPainel } from '@/components/admin/erro-painel';
import { Avatar } from '@/components/conta/avatar';
import { buttonVariants } from '@/components/ui/button';
import { callApi } from '@/lib/api';
import {
  dataDoHistorico,
  fraseDoHistorico,
  hrefHistorico,
  lerPaginaHistorico,
} from '@/lib/historico';
import { carregarAdmin, semAcesso } from '../acesso';

// Depende da sessão e da URL (`?pagina=`): montada a cada requisição.
export const dynamic = 'force-dynamic';

type HistoricoPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Só leitura (D-11): nenhum formulário, botão ou ação aqui. O histórico só cresce, por inserção, na API.
export default async function HistoricoPage({ searchParams }: HistoricoPageProps) {
  // A checagem mora na página também: o layout sozinho não protege a navegação no cliente.
  const acesso = await carregarAdmin();
  if (acesso.estado !== 'ok') return null;

  const pagina = lerPaginaHistorico(await searchParams);
  const resposta = await callApi(`/admin/historico${pagina > 1 ? `?pagina=${pagina}` : ''}`, {
    token: acesso.token,
    schema: historicoResponseSchema,
    prazoMs: 20_000,
  });
  if (semAcesso(resposta)) notFound();
  if (!resposta.ok) return <ErroPainel href={hrefHistorico(pagina)} />;
  const { itens, temMais } = resposta.dados;

  // Página além da última (URL antiga ou editada à mão): volta para as mais recentes.
  if (itens.length === 0 && pagina > 1) redirect(hrefHistorico(1));

  return (
    <section aria-labelledby="titulo-historico" className="flex flex-col gap-4">
      <h2 id="titulo-historico" className="text-heading font-sans font-bold">
        Histórico de papéis
      </h2>
      {itens.length === 0 ? (
        <div className="flex flex-col gap-2" data-testid="sem-historico">
          <h3 className="text-body font-bold">Nenhuma mudança ainda</h3>
          <p className="text-body">
            Quando alguém for promovido, rebaixado ou bloqueado, aparece aqui.
          </p>
        </div>
      ) : (
        <ol data-testid="historico-papeis" className="flex flex-col">
          {itens.map((entrada) => (
            <li key={entrada.id} className="border-border flex items-start gap-3 border-b py-3">
              <Avatar
                src={entrada.alvo.avatarUrl}
                nome={entrada.alvo.nome}
                handle={entrada.alvo.handle}
                tamanho={32}
                carregamento="lazy"
              />
              <div className="flex min-w-0 flex-col">
                <time
                  dateTime={entrada.quando}
                  className="text-label text-muted-foreground block font-normal"
                >
                  {dataDoHistorico(entrada.quando)}
                </time>
                <p className="text-body [overflow-wrap:anywhere]">{fraseDoHistorico(entrada)}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
      {temMais && (
        <Link
          href={hrefHistorico(pagina + 1)}
          className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}
        >
          Ver mais antigas
        </Link>
      )}
    </section>
  );
}
