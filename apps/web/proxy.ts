import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { authConfig, cookieOptionsFor } from '@/lib/supabase/server';

type CookieParaGravar = Parameters<NextResponse['cookies']['set']>;

// Renova a sessão do Supabase antes das páginas de servidor que a leem (D-25): o `getClaims()` gasta o
// refresh token quando o de acesso venceu, e só o proxy consegue gravar os cookies novos antes de o
// Server Component rodar (num Server Component o `set` é ignorado e o refresh token seria perdido).
// Nenhuma decisão de acesso aqui: o 404 do painel é da página (D-13). Sem cookie `sb-` não há o que renovar.
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });
  const config = authConfig();
  if (!config || !request.cookies.getAll().some(({ name }) => name.startsWith('sb-'))) {
    return resposta;
  }

  const gravados: CookieParaGravar[] = [];
  const sb = createServerClient(config.url, config.chave, {
    cookieOptions: cookieOptionsFor(config.siteUrl),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        // Cada cookie sai com as `options` que o helper manda (400 dias; a remoção vem com maxAge 0).
        for (const { name, value, options } of lista) {
          request.cookies.set(name, value);
          gravados.push([name, value, options]);
        }
        resposta = NextResponse.next({ request });
        for (const cookie of gravados) resposta.cookies.set(...cookie);
      },
    },
  });

  try {
    await sb.auth.getClaims();
  } catch {
    // Supabase fora: a página lê a sessão do jeito dela (e trata a falha); o proxy não derruba a requisição.
  }
  return resposta;
}

// Só as páginas de servidor que leem a sessão (AUTH-04: as públicas não pagam a renovação).
export const config = { matcher: ['/entrar', '/admin/:path*'] };
