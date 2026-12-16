import type { ReactNode } from 'react';
import { carregar } from './carregar';

// O `loading.tsx` faz a resposta começar antes de a página terminar, e depois disso o status HTTP já
// foi enviado (200). O layout fica fora dessa fronteira: espera o perfil, para o `@` oculto ou
// inexistente continuar respondendo 404 de verdade (D-19).
export default async function PerfilLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  await carregar(handle);
  return children;
}
