import Link from 'next/link';
import type { Pessoa } from '@blog/shared/papeis';
import { DialogoGerenciar } from '@/components/admin/dialogo-gerenciar';
import { Avatar } from '@/components/conta/avatar';
import { SeloPapel } from '@/components/conta/insignia';
import { Button, buttonVariants } from '@/components/ui/button';
import { CampoBusca, CampoSelect } from '@/components/ui/campos';
import {
  hrefPessoas,
  rotuloCargoDoCla,
  rotuloPapel,
  rotuloPublicacao,
  TEXTO_ULTIMA_FALHOU,
  textoContagem,
  textoUltimaConferencia,
  type FiltrosDaLista,
} from '@/lib/admin';

// A lista de pessoas do painel (S7, UI-SPEC "Aba Pessoas"): filtros, contagem, estado vazio, tabela, cards e
// paginação. Tudo é servidor e HTML nativo: busca, filtro e página moram na URL e funcionam sem JavaScript.
// Tabela (≥ 1024px) e cards (< 1024px) ficam os dois no HTML e a CSS escolhe qual aparece; o que está com
// `display: none` sai da árvore de acessibilidade, então cada pessoa é lida uma vez só.

const OPCOES_PAPEL = [
  { valor: 'todos', rotulo: 'Todos os papéis' },
  { valor: 'admin', rotulo: 'Admin' },
  { valor: 'moderator', rotulo: 'Moderador' },
  { valor: 'membro', rotulo: 'Membro' },
  { valor: 'comum', rotulo: 'Usuário comum' },
  { valor: 'bloqueada', rotulo: 'Publicação bloqueada' },
] as const;

const COLUNAS = ['Pessoa', 'Papel', 'Cargo do clã', 'Publicação', 'Última conferência', 'Ações'];

// Colunas que não são o nome nunca quebram: o nome (e o @) é quem cede espaço, em qualquer ponto.
const CELULA = 'text-label px-4 py-2 font-normal whitespace-nowrap';
const QUEBRA_EM_QUALQUER_PONTO = '[overflow-wrap:anywhere]';

// Os campos do filtro. O `<form method="get" role="search">` que os envolve mora na página: é ele que põe a
// busca, o papel e a página na URL e faz tudo funcionar sem JavaScript.
export function CamposDoFiltro({ filtros }: { filtros: FiltrosDaLista }) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end">
      <div className="md:flex-1">
        <CampoBusca
          id="busca-pessoas"
          name="q"
          rotulo="Buscar por nome ou @"
          defaultValue={filtros.q}
        />
      </div>
      <div className="md:w-56">
        <CampoSelect
          id="papel-pessoas"
          name="papel"
          rotulo="Papel"
          opcoes={OPCOES_PAPEL}
          defaultValue={filtros.papel}
        />
      </div>
      <Button type="submit" variant="secondary" size="sm" className="w-full md:w-auto">
        Filtrar pessoas
      </Button>
    </div>
  );
}

// Anunciada com `aria-live="polite"`: quem usa leitor de tela ouve o resultado da busca sem perder o foco.
export function ContagemPessoas({
  totalFiltrado,
  total,
}: {
  totalFiltrado: number;
  total: number;
}) {
  return (
    <p aria-live="polite" data-testid="contagem-pessoas" className="text-label font-normal">
      {textoContagem(totalFiltrado, total)}
    </p>
  );
}

// Busca sem resultado. Só com o filtro de papel (sem texto) não faz sentido falar de nome nem de grafia.
export function SemResultado({ filtros }: { filtros: FiltrosDaLista }) {
  const soPapel = filtros.q === '' && filtros.papel !== 'todos';
  return (
    <div className="flex flex-col gap-2" data-testid="sem-resultado">
      <h3 className="text-body font-bold">Ninguém encontrado</h3>
      <p className="text-body">
        {soPapel
          ? 'Ninguém com esse papel entrou no blog ainda. Experimente outro papel ou '
          : 'Ninguém com esse nome ou @ entrou no blog ainda. Confira a grafia ou '}
        <Link
          href={hrefPessoas({ q: '', papel: 'todos', pagina: 1 })}
          className="text-link underline underline-offset-4"
        >
          {soPapel ? 'limpe o filtro' : 'limpe a busca'}
        </Link>
        .
      </p>
    </div>
  );
}

// "Anterior" e "Próxima" são links de verdade (`secondary sm`) que levam q e papel junto; some quando cabe
// em uma página.
export function PaginacaoPessoas({
  filtros,
  paginas,
}: {
  filtros: FiltrosDaLista;
  paginas: number;
}) {
  if (paginas <= 1) return null;
  const { pagina } = filtros;
  const classe = buttonVariants({ variant: 'secondary', size: 'sm' });
  return (
    <nav aria-label="Paginação" className="flex flex-wrap items-center justify-center gap-4">
      {pagina > 1 && (
        <Link href={hrefPessoas(filtros, pagina - 1)} className={classe}>
          Anterior
        </Link>
      )}
      <span className="text-label font-normal">{`Página ${pagina} de ${paginas}`}</span>
      {pagina < paginas && (
        <Link href={hrefPessoas(filtros, pagina + 1)} className={classe}>
          Próxima
        </Link>
      )}
    </nav>
  );
}

// ── Pedaços repetidos na tabela e nos cards ────────────────────────────────────────────────────────────

function Identidade({ pessoa, souEu }: { pessoa: Pessoa; souEu: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Avatar
        src={pessoa.avatarUrl}
        nome={pessoa.nome}
        handle={pessoa.handle}
        tamanho={32}
        carregamento="lazy"
      />
      <div className="flex min-w-0 flex-col">
        <span className={`text-body font-bold ${QUEBRA_EM_QUALQUER_PONTO}`}>
          {pessoa.nome}
          {souEu && ' (você)'}
        </span>
        <span
          className={`text-label text-muted-foreground font-normal ${QUEBRA_EM_QUALQUER_PONTO}`}
        >
          @{pessoa.handle}
        </span>
      </div>
    </div>
  );
}

function PapelDaPessoa({ pessoa }: { pessoa: Pessoa }) {
  return pessoa.papel === 'none' ? rotuloPapel(pessoa) : <SeloPapel papel={pessoa.papel} />;
}

function UltimaConferencia({ pessoa }: { pessoa: Pessoa }) {
  return (
    <>
      {pessoa.ultimaConferencia ? (
        <time dateTime={pessoa.ultimaConferencia}>
          {textoUltimaConferencia(pessoa.ultimaConferencia)}
        </time>
      ) : (
        textoUltimaConferencia(null)
      )}
      {pessoa.ultimaFalhou && <span className="block">{TEXTO_ULTIMA_FALHOU}</span>}
    </>
  );
}

type ListaProps = { pessoas: Pessoa[]; euHandle: string; unicoAdmin: boolean };

// ≥ 1024px: a tabela com as 6 colunas.
export function TabelaPessoas({ pessoas, euHandle, unicoAdmin }: ListaProps) {
  return (
    <table className="hidden w-full text-left lg:table" data-testid="painel-pessoas">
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
        {pessoas.map((pessoa) => {
          const souEu = pessoa.handle === euHandle;
          return (
            <tr key={pessoa.id} data-testid="linha-pessoa" className="border-border border-b">
              <th scope="row" className="px-4 py-2 text-left font-normal">
                <Identidade pessoa={pessoa} souEu={souEu} />
              </th>
              <td className={CELULA}>
                <PapelDaPessoa pessoa={pessoa} />
              </td>
              <td className={CELULA}>{rotuloCargoDoCla(pessoa)}</td>
              <td className={CELULA}>{rotuloPublicacao(pessoa.publicacao)}</td>
              <td className={CELULA}>
                <UltimaConferencia pessoa={pessoa} />
              </td>
              <td className="px-4 py-2">
                <DialogoGerenciar pessoa={pessoa} souEu={souEu} unicoAdmin={unicoAdmin} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// < 1024px: um card por pessoa, com os campos num `<dl>` de duas colunas e o "Gerenciar" a 100%.
export function CartoesPessoas({ pessoas, euHandle, unicoAdmin }: ListaProps) {
  return (
    <ul className="flex flex-col gap-2 lg:hidden" data-testid="cartoes-pessoas">
      {pessoas.map((pessoa) => {
        const souEu = pessoa.handle === euHandle;
        return (
          <li
            key={pessoa.id}
            data-testid="cartao-pessoa"
            className="border-border flex flex-col gap-4 rounded-md border p-4"
          >
            <Identidade pessoa={pessoa} souEu={souEu} />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              <dt className="text-label text-muted-foreground font-bold">Papel</dt>
              <dd className="text-label font-normal">
                <PapelDaPessoa pessoa={pessoa} />
              </dd>
              <dt className="text-label text-muted-foreground font-bold">Cargo do clã</dt>
              <dd className="text-label font-normal">{rotuloCargoDoCla(pessoa)}</dd>
              <dt className="text-label text-muted-foreground font-bold">Publicação</dt>
              <dd className="text-label font-normal">{rotuloPublicacao(pessoa.publicacao)}</dd>
              <dt className="text-label text-muted-foreground font-bold">Última conferência</dt>
              <dd className="text-label font-normal">
                <UltimaConferencia pessoa={pessoa} />
              </dd>
            </dl>
            <DialogoGerenciar
              pessoa={pessoa}
              souEu={souEu}
              unicoAdmin={unicoAdmin}
              className="w-full"
            />
          </li>
        );
      })}
    </ul>
  );
}
