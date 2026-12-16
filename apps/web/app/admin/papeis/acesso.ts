import { notFound } from 'next/navigation';
import { cache } from 'react';
import { meResponseSchema, type MeResponse } from '@blog/shared/auth';
import { callApi, type CallApiResult } from '@/lib/api';
import { sessaoVerificada } from '@/lib/supabase/server';

export type AcessoAdmin =
  { estado: 'ok'; token: string; me: MeResponse } | { estado: 'indisponivel' };

export type DecisaoDeAcesso = AcessoAdmin | { estado: 'negado' };

// Decide a partir da resposta de `GET /me` (per D-13, D-14): só admin passa. Qualquer outra pessoa, ou um
// token que a API recusa, é `negado` (a página vira a 404 do clã). Prazo, rede e 5xx não dizem nada sobre o
// papel, então viram `indisponivel`: nunca "negado" por engano, nunca "ok" sem a confirmação da API.
export function decidirAcesso(
  resultado: CallApiResult<MeResponse>,
  token: string,
): DecisaoDeAcesso {
  if (resultado.ok) {
    return resultado.dados.papel === 'admin'
      ? { estado: 'ok', token, me: resultado.dados }
      : { estado: 'negado' };
  }
  if (resultado.motivo === 'http' && resultado.status !== undefined) {
    const { status } = resultado;
    if (status === 401 || status === 403 || status === 404) return { estado: 'negado' };
  }
  return { estado: 'indisponivel' };
}

// A página e o layout chamam as duas: o layout sozinho não protege a navegação no cliente, e o `cache` do
// React faz a chamada à API uma vez só por requisição.
export const carregarAdmin = cache(async (): Promise<AcessoAdmin> => {
  const sessao = await sessaoVerificada();
  if (!sessao) notFound();
  const resultado = await callApi('/me', {
    token: sessao.token,
    schema: meResponseSchema,
    prazoMs: 20_000,
  });
  const decisao = decidirAcesso(resultado, sessao.token);
  if (decisao.estado === 'negado') notFound();
  return decisao;
});

// A API recusou o token ou o papel: o painel deixa de existir para a pessoa (a 404 do clã).
export function semAcesso(resposta: CallApiResult<unknown>): boolean {
  return (
    !resposta.ok && resposta.motivo === 'http' && [401, 403, 404].includes(resposta.status ?? 0)
  );
}
