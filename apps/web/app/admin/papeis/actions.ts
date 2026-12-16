'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { papelSchema } from '@blog/shared/auth';
import { resultadoMudancaSchema } from '@blog/shared/papeis';
import { callApi, type CallApiResult } from '@/lib/api';
import { AVISO_COOKIE } from '@/lib/aviso';
import { mensagemResultado, origemPermitida } from '@/lib/admin';
import {
  authConfig,
  cookieOptionsFor,
  sessaoVerificada,
  type AuthConfig,
} from '@/lib/supabase/server';

// `status` e `codigo` vêm da API (409 `ultimo_admin`...); a frase do erro é montada no diálogo, que sabe o nome.
// `irPara`: a pessoa deixou de poder estar aqui (sessão expirada, papel perdido, auto-rebaixamento). O cliente
// recarrega a página inteira nesse destino, e não só navega: o estado da sessão do header e o aviso de uso único
// só se atualizam num carregamento novo, e um `redirect()` de Server Action é navegação suave.
export type ResultadoAcao =
  | { ok: true; mensagem: string; irPara?: string }
  | { ok: false; irPara?: string; status?: number; codigo?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAINEL = '/admin/papeis';
const VOLTA_AO_PAINEL = `/entrar?erro=sessao&next=${PAINEL}`;
const FALHA: ResultadoAcao = { ok: false };
const SESSAO_EXPIRADA: ResultadoAcao = { ok: false, irPara: VOLTA_AO_PAINEL };

function texto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === 'string' ? valor : '';
}

// Antes de qualquer coisa: a origem da requisição (T-03-48, além da checagem nativa do Next) e a sessão
// (T-03-47). Quem autoriza de verdade é a API (`@Papeis('admin')`), que relê o papel no banco.
type Preparo = { token: string; config: AuthConfig } | { falha: ResultadoAcao };

async function prepararAcao(): Promise<Preparo> {
  const config = authConfig();
  if (!config || !origemPermitida((await headers()).get('origin'), config.siteUrl)) {
    return { falha: FALHA };
  }
  const sessao = await sessaoVerificada();
  if (!sessao) return { falha: SESSAO_EXPIRADA };
  return { token: sessao.token, config };
}

// 401: a sessão acabou, volta para Entrar. 403: a pessoa deixou de ser admin, e o painel passa a ser a 404.
// O resto (409, 5xx, prazo) fica na confirmação, que mostra a mensagem.
function falhaDaApi(resposta: Extract<CallApiResult<unknown>, { ok: false }>): ResultadoAcao {
  if (resposta.motivo === 'http') {
    if (resposta.status === 401) return SESSAO_EXPIRADA;
    if (resposta.status === 403) return { ok: false, irPara: PAINEL };
  }
  return { ok: false, status: resposta.status, codigo: resposta.codigo };
}

// Server Action do diálogo "Gerenciar": muda o papel de uma pessoa (AUTH-05, D-10).
export async function mudarPapel(
  _anterior: ResultadoAcao | null,
  formData: FormData,
): Promise<ResultadoAcao> {
  const pessoaId = texto(formData, 'pessoaId');
  const papel = papelSchema.safeParse(texto(formData, 'papel'));
  // O papel de antes só serve para a frase do resultado ("agora é moderador, não mais admin").
  const antes = papelSchema.safeParse(texto(formData, 'papelAnterior'));
  if (!UUID.test(pessoaId) || !papel.success) return FALHA;

  const preparo = await prepararAcao();
  if ('falha' in preparo) return preparo.falha;

  const resposta = await callApi(`/admin/pessoas/${pessoaId}/papel`, {
    metodo: 'POST',
    token: preparo.token,
    corpo: { papel: papel.data },
    schema: resultadoMudancaSchema,
    prazoMs: 20_000,
  });
  if (!resposta.ok) return falhaDaApi(resposta);

  // O admin que se rebaixa deixa de ter o painel: grava o aviso de uso único e manda para a capa (D-10).
  const nome = resposta.dados.pessoa.nome;
  const anterior = antes.success ? antes.data : 'none';
  const mensagem = mensagemResultado(
    { tipo: 'papel', para: papel.data },
    { nome, papel: anterior },
  );
  if (resposta.dados.rebaixouASiMesmo) {
    const store = await cookies();
    store.set(AVISO_COOKIE, 'rebaixou', {
      ...cookieOptionsFor(preparo.config.siteUrl),
      maxAge: 300,
    });
    return { ok: true, mensagem, irPara: '/' };
  }

  revalidatePath(PAINEL);
  return { ok: true, mensagem };
}

// Server Action do diálogo "Gerenciar": bloqueia ou desbloqueia a publicação (D-08).
export async function mudarPublicacao(
  _anterior: ResultadoAcao | null,
  formData: FormData,
): Promise<ResultadoAcao> {
  const pessoaId = texto(formData, 'pessoaId');
  const bloqueada = texto(formData, 'bloqueada');
  if (!UUID.test(pessoaId) || (bloqueada !== 'true' && bloqueada !== 'false')) return FALHA;

  const preparo = await prepararAcao();
  if ('falha' in preparo) return preparo.falha;

  const resposta = await callApi(`/admin/pessoas/${pessoaId}/publicacao`, {
    metodo: 'POST',
    token: preparo.token,
    corpo: { bloqueada: bloqueada === 'true' },
    schema: resultadoMudancaSchema,
    prazoMs: 20_000,
  });
  if (!resposta.ok) return falhaDaApi(resposta);

  revalidatePath(PAINEL);
  const { nome } = resposta.dados.pessoa;
  return {
    ok: true,
    mensagem: mensagemResultado(
      { tipo: 'publicacao', bloquear: bloqueada === 'true' },
      { nome, papel: 'none' },
    ),
  };
}
