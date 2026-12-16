'use client';

import { useSessao } from '@/components/conta/menu-conta';
import type { SessaoWeb } from '@/lib/sessao';

// Só a sessão confirmada pela API, com o mesmo @ do perfil, é a dona (T-03-71). O texto é fixo.
export function ehDono(sessao: SessaoWeb | null, handle: string): boolean {
  return sessao?.estado === 'logado' && sessao.confirmada && sessao.me.perfil.handle === handle;
}

export function NotaDono({ handle }: { handle: string }) {
  const sessao = useSessao();
  if (!ehDono(sessao, handle)) return null;
  return (
    <p className="text-label text-muted-foreground font-normal">
      Este é o seu perfil. O nome, o avatar e os cargos vêm do Discord e se atualizam quando você
      entra e uma vez por dia.
    </p>
  );
}
