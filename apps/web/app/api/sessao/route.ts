import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { meResponseSchema } from '@blog/shared/auth';
import { callApi, conferirSessaoNaApi } from '@/lib/api';
import {
  CONTA_COOKIE,
  CONTA_COOKIE_MAX_AGE_S,
  codificarConta,
  decodificarConta,
} from '@/lib/conta-cookie';
import { resolverSessao, sessaoWebSchema } from '@/lib/sessao';
import { authConfig, cookieOptionsFor, sessaoVerificada } from '@/lib/supabase/server';

// Estado da sessão para o header. O layout é estático e não lê cookies (regra da Fase 2): o cliente
// chama esta rota uma vez por carregamento. Nunca vai para cache (T-03-37).
export const dynamic = 'force-dynamic';

const PRAZO_MS = 3000;

export async function GET() {
  const config = authConfig();
  const sessao = await sessaoVerificada(config);
  const store = await cookies();
  const conta = decodificarConta(store.get(CONTA_COOKIE)?.value);

  const resultado = await resolverSessao({
    sessao,
    conta,
    buscarMe: (token) => callApi('/me', { token, schema: meResponseSchema, prazoMs: PRAZO_MS }),
    conferir: (token) => conferirSessaoNaApi(token, PRAZO_MS),
  });

  if (config) {
    const opcoes = { ...cookieOptionsFor(config.siteUrl) };
    if (resultado.estado === 'deslogado') {
      if (store.has(CONTA_COOKIE)) store.set(CONTA_COOKIE, '', { ...opcoes, maxAge: 0 });
    } else if (resultado.confirmada) {
      const { nome, avatarUrl, handle } = resultado.me.perfil;
      store.set(CONTA_COOKIE, codificarConta({ nome, avatarUrl, handle }), {
        ...opcoes,
        maxAge: CONTA_COOKIE_MAX_AGE_S,
      });
    }
  }

  return NextResponse.json(sessaoWebSchema.parse(resultado), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
