import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { meResponseSchema } from '@blog/shared/auth';
import { AVISO_COOKIE } from '@/lib/aviso';
import { callApi, conferirSessaoNaApi } from '@/lib/api';
import {
  CONTA_COOKIE,
  CONTA_COOKIE_MAX_AGE_S,
  codificarConta,
  decodificarConta,
} from '@/lib/conta-cookie';
import { conviteDoDiscord, resolverSessao, sessaoWebSchema, tipoDeAviso } from '@/lib/sessao';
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

  // Aviso de uso único (D-23): lido e apagado na mesma resposta, então nunca volta ao recarregar. O valor
  // só escolhe um tipo da lista fechada (T-03-39); o convite vem da configuração do servidor (T-03-40).
  const tipo = tipoDeAviso(store.get(AVISO_COOKIE)?.value);
  const aviso = tipo ? { tipo, convite: conviteDoDiscord(process.env.DISCORD_INVITE_URL) } : null;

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

  if (config && store.has(AVISO_COOKIE)) {
    store.set(AVISO_COOKIE, '', { ...cookieOptionsFor(config.siteUrl), maxAge: 0 });
  }

  return NextResponse.json(sessaoWebSchema.parse(aviso ? { ...resultado, aviso } : resultado), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
