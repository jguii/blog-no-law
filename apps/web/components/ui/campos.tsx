import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Campos nativos do painel (UI-SPEC "Component Inventory"): `<input>`, `<select>` e radio/checkbox com os
// tokens do tema, sem pacote de formulário. O rótulo é sempre visível e ligado ao campo (nada de
// placeholder como rótulo) e a altura é de 44px, o alvo de toque da fase.

const ROTULO = 'text-label font-bold';

// Contorno de 2px `--input` (4,77:1 no escuro e 4,26:1 no claro sobre o card), raio de 6px e fundo vazio.
const CAMPO =
  'h-11 w-full rounded-md border-2 border-input bg-transparent px-4 text-body text-foreground';

type CampoBuscaProps = Omit<ComponentProps<'input'>, 'type' | 'id'> & {
  id: string;
  rotulo: string;
};

// `maxLength` de 64: o mesmo teto de `pessoasQuerySchema.q`, para o campo não deixar digitar o que a API recusa.
export function CampoBusca({ id, rotulo, className, maxLength = 64, ...props }: CampoBuscaProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      <input
        id={id}
        type="search"
        maxLength={maxLength}
        className={cn(CAMPO, className)}
        {...props}
      />
    </div>
  );
}

type OpcaoDoSelect = { valor: string; rotulo: string };

type CampoSelectProps = Omit<ComponentProps<'select'>, 'id' | 'children'> & {
  id: string;
  rotulo: string;
  opcoes: readonly OpcaoDoSelect[];
};

export function CampoSelect({ id, rotulo, opcoes, className, ...props }: CampoSelectProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      <select id={id} className={cn(CAMPO, 'cursor-pointer', className)} {...props}>
        {opcoes.map((opcao) => (
          // A lista aberta do navegador usa estas cores: sem elas ela herdaria o fundo transparente do campo.
          <option key={opcao.valor} value={opcao.valor} className="bg-card text-card-foreground">
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

type OpcaoProps = Omit<ComponentProps<'input'>, 'type' | 'children'> & {
  tipo: 'radio' | 'checkbox';
  rotulo: ReactNode;
  descricao?: ReactNode;
};

// Radio ou checkbox nativo com o rótulo inteiro clicável (mínimo de 44px) e a cor de destaque do tema.
export function Opcao({ tipo, rotulo, descricao, className, ...props }: OpcaoProps) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 py-1 has-disabled:cursor-not-allowed has-disabled:opacity-60',
        className,
      )}
    >
      <input type={tipo} className="accent-primary mt-1 size-5 shrink-0" {...props} />
      <span className="flex flex-col">
        <span className="text-body font-bold">{rotulo}</span>
        {descricao !== undefined && (
          <span className="text-label text-muted-foreground font-normal">{descricao}</span>
        )}
      </span>
    </label>
  );
}
