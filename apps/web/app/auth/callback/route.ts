import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { conferirSessaoNaApi } from '@/lib/api';
import { AVISO_COOKIE, avisoDoLogin, desfechoDoLogin } from '@/lib/aviso';
import { CONTA_COOKIE, CONTA_COOKIE_MAX_AGE_S, codificarConta } from '@/lib/conta-cookie';
import { caminhoSeguro } from '@/lib/safe-next';
import { authConfig, cookieOptionsFor, supabaseServer } from '@/lib/supabase/server';

// Volta do Discord: troca o código, tira o `provider_token` do cookie, confere a pessoa na API e a
// devolve ao destino guardado. Os desfechos de erro
// (recusa, limite, API lenta) saem de `desfechoDoLogin`.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = authConfig();
  // O destino sai do SITE_URL: `request.url` pode vir com outro nome de host (o `next start` troca
  // 127.0.0.1 por localhost), e os cookies de sessão são do host em que o login terminou.
  const base = config?.siteUrl ?? request.url;
  const para = (caminho: string) => NextResponse.redirect(new URL(caminho, base), 302);

  if (url.searchParams.get('error') === 'access_denied') return para('/entrar?erro=cancelado');
  const code = url.searchParams.get('code');
  if (!code || !config) return para('/entrar?erro=falha');

  const sb = await supabaseServer(config);
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.session) return para('/entrar?erro=falha');

  // Regrava o cookie sem `provider_token` nem `provider_refresh_token` (só o token de acesso e o de renovação).
  const { error: erroSessao } = await sb.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  if (erroSessao) {
    // O cookie da troca ainda carrega o `provider_token`: não deixa a pessoa meio logada, sem perfil.
    try {
      await sb.auth.signOut({ scope: 'local' });
    } catch {
      // a falha do signOut não prende a pessoa na tela de erro
    }
    return para('/entrar?erro=falha');
  }

  const conferencia = await conferirSessaoNaApi(data.session.access_token, 8000);
  const desfecho = desfechoDoLogin(conferencia);
  if (desfecho.tipo === 'erro') {
    // A API recusou ou limitou: não deixa a pessoa meio logada, sem perfil.
    await sb.auth.signOut({ scope: 'local' });
    return para(desfecho.erro === 'limite' ? '/entrar?erro=limite' : '/entrar?erro=falha');
  }
  // API lenta ou fora: a tela de espera (03-12) refaz a conferência e usa o `nl_next` guardado.
  if (desfecho.tipo === 'conferindo' || !conferencia.ok) return para('/entrar/conferindo');

  const store = await cookies();
  const next = caminhoSeguro(store.get('nl_next')?.value);
  store.set('nl_next', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure: config.siteUrl.protocol === 'https:',
  });

  // Aviso de uso único (5 min) e conta da última sessão confirmada (30 dias). `maxAge` vem depois do spread
  // porque `cookieOptionsFor` traz a vida da sessão.
  const opcoes = cookieOptionsFor(config.siteUrl);
  const aviso = avisoDoLogin(conferencia.dados);
  if (aviso) store.set(AVISO_COOKIE, aviso, { ...opcoes, maxAge: 300 });
  const { nome, avatarUrl, handle } = conferencia.dados.perfil;
  store.set(CONTA_COOKIE, codificarConta({ nome, avatarUrl, handle }), {
    ...opcoes,
    maxAge: CONTA_COOKIE_MAX_AGE_S,
  });
  return para(next);
}
