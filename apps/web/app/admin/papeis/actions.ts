'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { papelSchema } from '@blog/shared/auth';
import { resultadoMudancaSchema } from '@blog/shared/papeis';
import { callApi } from '@/lib/api';
import { sessaoVerificada } from '@/lib/supabase/server';

export type ResultadoAcao = { ok: true; mensagem: string } | { ok: false; erro: 'generico' };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VOLTA_AO_PAINEL = '/entrar?erro=sessao&next=/admin/papeis';

function texto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === 'string' ? valor : '';
}

// Server Action do diálogo "Gerenciar": muda o papel de uma pessoa. A sessão é conferida aqui, no
// servidor; quem autoriza de verdade é a API (`@Papeis('admin')`), que relê o papel no banco.
export async function mudarPapel(
  _anterior: ResultadoAcao | null,
  formData: FormData,
): Promise<ResultadoAcao> {
  const pessoaId = texto(formData, 'pessoaId');
  const papel = papelSchema.safeParse(texto(formData, 'papel'));
  if (!UUID.test(pessoaId) || !papel.success) return { ok: false, erro: 'generico' };

  const sessao = await sessaoVerificada();
  if (!sessao) redirect(VOLTA_AO_PAINEL);

  const resposta = await callApi(`/admin/pessoas/${pessoaId}/papel`, {
    metodo: 'POST',
    token: sessao.token,
    corpo: { papel: papel.data },
    schema: resultadoMudancaSchema,
    prazoMs: 20_000,
  });
  if (!resposta.ok) return { ok: false, erro: 'generico' };

  revalidatePath('/admin/papeis');
  const { nome } = resposta.dados.pessoa;
  return {
    ok: true,
    mensagem: papel.data === 'admin' ? `${nome} agora é admin.` : `${nome} agora é moderador.`,
  };
}
