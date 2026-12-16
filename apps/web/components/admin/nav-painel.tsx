'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItemClassName } from '@/lib/nav';

// As abas do painel são rotas (UI-SPEC P7), não abas ARIA.
export const ABAS_PAINEL = [
  { href: '/admin/papeis', rotulo: 'Pessoas' },
  { href: '/admin/papeis/insignias', rotulo: 'Insígnias' },
  { href: '/admin/papeis/historico', rotulo: 'Histórico' },
] as const;

export function NavPainel() {
  const pathname = usePathname();
  return (
    <nav aria-label="Seções do painel" className="flex flex-wrap gap-2">
      {ABAS_PAINEL.map((aba) => {
        const ativa = pathname === aba.href;
        return (
          <Link
            key={aba.href}
            href={aba.href}
            aria-current={ativa ? 'page' : undefined}
            className={navItemClassName({ variant: 'pill', active: ativa })}
          >
            {aba.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
