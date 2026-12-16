'use client';

import { useState, type MouseEvent } from 'react';
import { usePathname } from 'next/navigation';
import { DiscordIcon } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { caminhoSeguro } from '@/lib/safe-next';
import { cn } from '@/lib/utils';

export type VarianteEntrar = 'pagina' | 'faixa' | 'painel';

type BotaoEntrarProps = {
  variante: VarianteEntrar;
  // Destino de volta explícito (a página /entrar repassa o `next` recebido). Sem ele vale o caminho atual.
  next?: string;
};

export const TEXTO_ENTRAR = 'Entrar com Discord';
export const TEXTO_PENDENTE = 'Abrindo o Discord…';

// Link para a rota de início do login. O destino de volta passa por `caminhoSeguro` (D-23).
export function hrefDeEntrar(destino: string): string {
  return `/entrar/iniciar?next=${encodeURIComponent(caminhoSeguro(destino))}`;
}

// Decide o que o clique faz: o primeiro marca o botão como pendente e segue a navegação; o segundo,
// com o botão já pendente, não navega de novo.
export function aoClicarEntrar(pendente: boolean): { navegar: boolean; pendente: true } {
  return { navegar: !pendente, pendente: true };
}

const CLASSES: Record<VarianteEntrar, string> = {
  pagina: buttonVariants({ variant: 'primary' }),
  faixa: buttonVariants({ variant: 'secondary', size: 'sm' }),
  painel: cn(buttonVariants({ variant: 'primary' }), 'w-full'),
};

// Botão "Entrar com Discord" em três formatos (D-22): página, faixa do header e painel ☰. É um link
// (a rota de início faz o redirecionamento do servidor). O logo é sempre branco (resposta A2).
export function BotaoEntrar({ variante, next }: BotaoEntrarProps) {
  const caminhoAtual = usePathname();
  const [pendente, setPendente] = useState(false);
  const href = hrefDeEntrar(next ?? caminhoAtual ?? '/');

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    const { navegar } = aoClicarEntrar(pendente);
    if (!navegar) {
      event.preventDefault();
      return;
    }
    // Sem destino explícito, a busca da URL atual também volta (só o navegador a conhece).
    if (next === undefined) {
      event.currentTarget.href = hrefDeEntrar(window.location.pathname + window.location.search);
    }
    setPendente(true);
  }

  return (
    <a
      href={href}
      data-testid="botao-entrar"
      aria-disabled={pendente ? 'true' : undefined}
      onClick={onClick}
      className={CLASSES[variante]}
    >
      <span className="text-white">
        <DiscordIcon />
      </span>
      {pendente ? (
        TEXTO_PENDENTE
      ) : variante === 'faixa' ? (
        <>
          <span className="lg:hidden">
            Entrar<span className="sr-only"> com Discord</span>
          </span>
          <span className="hidden lg:inline">{TEXTO_ENTRAR}</span>
        </>
      ) : (
        TEXTO_ENTRAR
      )}
    </a>
  );
}
