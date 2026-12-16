import { notFound } from 'next/navigation';
import { cache } from 'react';
import { respostaMembroSchema } from '@blog/shared/membros';
import { callApi } from '@/lib/api';

// `/membros/@zeca` chega como `%40zeca`. Sem o `@` na frente a URL não é de perfil.
function handleDaUrl(bruto: string): string | null {
  let texto: string;
  try {
    texto = decodeURIComponent(bruto);
  } catch {
    return null;
  }
  return texto.startsWith('@') ? texto.slice(1) : null;
}

// Compartilhada pelo layout, pelo `generateMetadata` e pela página (o `cache` do React evita repetir a
// chamada dentro da mesma requisição).
export const carregar = cache(async (bruto: string) => {
  const handle = handleDaUrl(bruto);
  if (handle === null) notFound();
  const resultado = await callApi(`/membros/${encodeURIComponent(handle)}`, {
    schema: respostaMembroSchema,
  });
  if (!resultado.ok) {
    if (resultado.motivo === 'http' && resultado.status === 404) notFound();
    throw new Error('Perfil indisponível');
  }
  return resultado.dados;
});
