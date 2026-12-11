'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

// Classes literais (o Tailwind só gera o que aparece por inteiro no código) e nada de estilo inline.
const LADOS = { 32: 'size-8', 80: 'size-20', 96: 'size-24' } as const;
const TEXTO = { 32: 'text-xs', 80: 'text-3xl', 96: 'text-4xl' } as const;

type AvatarProps = {
  src: string | null;
  nome: string;
  handle?: string | null;
  // Lado do círculo em px (32 no header e no menu).
  tamanho: keyof typeof LADOS;
  carregamento?: 'eager' | 'lazy';
  className?: string;
};

// A CDN do Discord devolve a imagem no tamanho de `size`; pedimos o dobro do exibido (telas 2x).
export function urlDoAvatar(src: string, tamanho: number): string {
  try {
    const url = new URL(src);
    url.searchParams.set('size', String(tamanho * 2));
    return url.toString();
  } catch {
    return src;
  }
}

// Iniciais (D-21): a primeira letra de cada uma das duas primeiras palavras do nome; com uma palavra só, as
// duas primeiras letras; sem letras no nome, as duas primeiras letras do @. Sempre em maiúsculas.
export function iniciaisDe(nome: string, handle?: string | null): string {
  const letras = (texto: string) => texto.match(/\p{L}/gu) ?? [];
  const palavras = nome
    .split(/\s+/)
    .map(letras)
    .filter((l) => l.length > 0);
  let iniciais: string[];
  if (palavras.length >= 2) iniciais = [palavras[0]![0]!, palavras[1]![0]!];
  else if (palavras.length === 1) iniciais = palavras[0]!.slice(0, 2);
  else iniciais = letras(handle ?? '').slice(0, 2);
  return iniciais.join('').toLocaleUpperCase();
}

export function mostraIniciais(src: string | null, falhou: boolean): boolean {
  return src === null || falhou;
}

// Avatar da pessoa (D-21): `<img>` nativo da CDN do Discord num círculo de tamanho fixo desde o
// servidor, para não haver salto de layout. A imagem é decorativa (`alt=""`): o nome está ao lado. Sem
// `src`, ou quando a imagem falha, o mesmo círculo mostra as iniciais.
export function Avatar({
  src,
  nome,
  handle,
  tamanho,
  carregamento = 'eager',
  className,
}: AvatarProps) {
  // A URL que falhou: uma imagem nova (outro `src`) ganha nova chance sem precisar de efeito.
  const [srcFalhou, setSrcFalhou] = useState<string | null>(null);
  const falhou = srcFalhou !== null && srcFalhou === src;
  const imagem = useRef<HTMLImageElement>(null);

  // A imagem pode falhar antes da hidratação, quando o `onError` ainda não existia.
  useEffect(() => {
    const el = imagem.current;
    if (el && el.complete && el.naturalWidth === 0) setSrcFalhou(src);
  }, [src]);

  const iniciais = mostraIniciais(src, falhou);
  return (
    <span
      aria-hidden="true"
      className={cn(
        LADOS[tamanho],
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-border bg-secondary',
        iniciais && cn('font-bold text-secondary-foreground', TEXTO[tamanho]),
        className,
      )}
    >
      {iniciais ? (
        iniciaisDe(nome, handle)
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- imagem remota pequena e sem otimização do Next
        <img
          ref={imagem}
          src={urlDoAvatar(src!, tamanho)}
          alt=""
          width={tamanho}
          height={tamanho}
          decoding="async"
          loading={carregamento}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setSrcFalhou(src)}
        />
      )}
    </span>
  );
}
