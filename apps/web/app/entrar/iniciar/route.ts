import { after, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { caminhoSeguro } from '@/lib/safe-next';
import { authConfig, supabaseServer } from '@/lib/supabase/server';

// Início do login: guarda o destino de volta (validado), acorda a API e manda para o OAuth do Supabase (PKCE).
export async function GET(request: Request) {
  const config = authConfig();
  const falha = () => NextResponse.redirect(new URL('/entrar?erro=falha', request.url), 302);
  if (!config) return falha();

  const next = caminhoSeguro(new URL(request.url).searchParams.get('next'));
  const sb = await supabaseServer(config);
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: 'discord',
    options: {
      redirectTo: `${config.siteUrl.origin}/auth/callback`,
      skipBrowserRedirect: true,
    },
  });
  if (error || !data.url) return falha();

  (await cookies()).set('nl_next', next, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
    secure: config.siteUrl.protocol === 'https:',
  });

  // Acorda a API (a Render dorme) enquanto a pessoa autoriza no Discord.
  after(async () => {
    const api = process.env.API_URL;
    if (api) await fetch(`${api}/health/live`, { cache: 'no-store' }).catch(() => undefined);
  });

  return NextResponse.redirect(data.url, 302);
}
