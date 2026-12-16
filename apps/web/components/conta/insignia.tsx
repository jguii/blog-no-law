import type { PerfilPublico } from '@blog/shared/membros';
import { corDaInsignia } from '@/lib/contrast';

type Papel = NonNullable<PerfilPublico['papel']>;

const TITULO = 'Cargos no Discord';
const NOMES_DE_PAPEL: Record<Papel, string> = { admin: 'Admin', moderator: 'Moderador' };

// Ponto de 12px na cor do cargo (D-16). A cor entra como atributo `fill` de dois círculos (um por tema,
// trocados só por classe), nunca como `style`: a CSP não aceita estilo inline e a cor é de terceiros.
function Ponto({ cor }: { cor: number }) {
  const escuro = corDaInsignia(cor, 'dark');
  const claro = corDaInsignia(cor, 'light');
  if ('neutra' in escuro || 'neutra' in claro) {
    return (
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
        <circle cx="6" cy="6" r="6" className="fill-muted-foreground" />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0">
      <circle cx="6" cy="6" r="6" fill={escuro.hex} className="light:hidden" />
      <circle cx="6" cy="6" r="6" fill={claro.hex} className="hidden light:inline" />
    </svg>
  );
}

const CLASSES_INSIGNIA =
  'text-label border-border bg-muted text-foreground inline-flex max-w-full items-center gap-1 rounded-md border px-2 py-1';

export function Insignia({ nome, cor }: { nome: string; cor: number }) {
  return (
    <li className={CLASSES_INSIGNIA}>
      <Ponto cor={cor} />
      <span className="[overflow-wrap:anywhere]">{nome}</span>
    </li>
  );
}

// A mesma insígnia, sem o `<li>`: a prévia da aba Insígnias do painel (D-16), que já mora dentro de um item
// de lista. Sai exatamente como no perfil, no tema atual.
export function PreviaInsignia({ nome, cor }: { nome: string; cor: number }) {
  return (
    <span className={CLASSES_INSIGNIA}>
      <Ponto cor={cor} />
      <span className="[overflow-wrap:anywhere]">{nome}</span>
    </span>
  );
}

// Sem nenhuma insígnia a seção inteira some (sem título vazio).
export function ListaInsignias({ insignias }: { insignias: PerfilPublico['insignias'] }) {
  if (insignias.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-label text-muted-foreground">{TITULO}</h2>
      <ul aria-label={TITULO} className="flex flex-wrap gap-2" data-testid="perfil-insignias">
        {insignias.map((i) => (
          <Insignia key={i.id} nome={i.nome} cor={i.cor} />
        ))}
      </ul>
    </section>
  );
}

export function SeloPapel({ papel }: { papel: Papel }) {
  return (
    <span className="text-label bg-primary text-primary-foreground inline-flex rounded-sm px-2 py-1">
      {NOMES_DE_PAPEL[papel]}
    </span>
  );
}
