import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { conferirSessaoNaApi } from '@/lib/api';
import { AVISO_COOKIE, avisoDoLogin, desfechoDoLogin } from '@/lib/aviso';
import { CONTA_COOKIE, CONTA_COOKIE_MAX_AGE_S, codificarConta } from '@/lib/conta-cookie';
import { caminhoSeguro } from '@/lib/safe-next';
import {
  authConfig,
  cookieOptionsFor,
  sessaoVerificada,
  supabaseServer,
} from '@/lib/supabase/server';

// A conferência pode levar até 60 s com a API acordando; o resto é folga para a rota.
export const maxDuration = 90;

const PRAZO_MS = 60_000;

const SEM_CACHE = { 'Cache-Control': 'no-store' };

function destino(caminho: string) {
  return NextResponse.json({ destino: caminho }, { headers: SEM_CACHE });
}

// Segunda tentativa da conferência do login (tela de espera, D-02). Só `POST` e só do próprio site: o
// `Origin` é obrigatório e precisa ser o do SITE_URL (T-03-41), como em `/api/sair`. A resposta é sempre
// um destino, para o cliente poder navegar de qualquer jeito (T-03-42).
export async function POST(request: Request) {
  const config = authConfig();
  if (!config || request.headers.get('origin') !== config.siteUrl.origin) {
    return new NextResponse(null, { status: 403, headers: SEM_CACHE });
  }

  const sessao = await sessaoVerificada(config);
  if (!sessao) return destino('/entrar?erro=sessao');

  const conferencia = await conferirSessaoNaApi(sessao.token, PRAZO_MS);
  const desfecho = desfechoDoLogin(conferencia);

  if (desfecho.tipo === 'erro') {
    // Recusa ou limite: não deixa a pessoa meio logada, sem perfil (igual ao callback).
    try {
      const sb = await supabaseServer(config);
      await sb.auth.signOut({ scope: 'local' });
    } catch {
      // a rota segue para a tela de erro mesmo assim
    }
    return destino(desfecho.erro === 'limite' ? '/entrar?erro=limite' : '/entrar?erro=falha');
  }

  const store = await cookies();
  const proximo = caminhoSeguro(store.get('nl_next')?.value);
  store.set('nl_next', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure: config.siteUrl.protocol === 'https:',
  });

  const opcoes = cookieOptionsFor(config.siteUrl);
  if (conferencia.ok) {
    // O callback não deu aviso nenhum (a espera começou lá) e a primeira tentativa dele pode já ter
    // criado o perfil na API, então `primeiroLogin` vem falso aqui: quem chega pela espera recebe as
    // boas-vindas de quem entrou agora.
    const aviso = avisoDoLogin({ ...conferencia.dados, primeiroLogin: true });
    if (aviso) store.set(AVISO_COOKIE, aviso, { ...opcoes, maxAge: 300 });
    const { nome, avatarUrl, handle } = conferencia.dados.perfil;
    store.set(CONTA_COOKIE, codificarConta({ nome, avatarUrl, handle }), {
      ...opcoes,
      maxAge: CONTA_COOKIE_MAX_AGE_S,
    });
  } else {
    // Passou do teto (D-04): segue logado como estava, sem virar membro por ter passado do prazo.
    store.set(AVISO_COOKIE, 'discord-fora', { ...opcoes, maxAge: 300 });
  }
  return destino(proximo);
}
