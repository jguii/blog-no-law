import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { AVISO_COOKIE } from '@/lib/aviso';
import { CONTA_COOKIE } from '@/lib/conta-cookie';
import { authConfig, cookieOptionsFor, supabaseServer } from '@/lib/supabase/server';

// Sair só deste aparelho (AUTH-02, D-26). Só `POST` (um `GET` não sai: sem export, o Next responde 405) e
// só do próprio site: o `Origin` é obrigatório e precisa ser o do SITE_URL (T-03-36; os cookies também
// são `SameSite=Lax`).
export async function POST(request: Request) {
  const config = authConfig();
  if (!config || request.headers.get('origin') !== config.siteUrl.origin) {
    return new NextResponse(null, { status: 403 });
  }

  // Falha do Supabase não pode prender a pessoa na sessão: os cookies saem de qualquer jeito.
  try {
    const sb = await supabaseServer(config);
    await sb.auth.signOut({ scope: 'local' });
  } catch {
    // segue para apagar os cookies locais
  }

  const store = await cookies();
  const apagar = { ...cookieOptionsFor(config.siteUrl), maxAge: 0 };
  for (const { name } of store.getAll()) {
    if (name.startsWith('sb-') || name === CONTA_COOKIE) store.set(name, '', apagar);
  }
  // Despedida de uso único (AUTH-02): a capa lê e apaga, como os avisos do login.
  store.set(AVISO_COOKIE, 'saiu', { ...cookieOptionsFor(config.siteUrl), maxAge: 300 });
  return NextResponse.redirect(new URL('/', config.siteUrl), 303);
}
