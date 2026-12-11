import { cn } from '@/lib/utils';

// Classes literais (o Tailwind só gera o que aparece por inteiro no código) e nada de estilo inline.
const LADOS = { 32: 'size-8', 80: 'size-20', 96: 'size-24' } as const;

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

// Avatar da pessoa (D-21): `<img>` nativo da CDN do Discord num círculo de tamanho fixo desde o
// servidor, para não haver salto de layout. A imagem é decorativa (`alt=""`): o nome está ao lado. O
// fallback de iniciais quando a imagem falha é do 03-22.
export function Avatar({ src, tamanho, carregamento = 'eager', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        LADOS[tamanho],
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-border bg-secondary',
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- imagem remota pequena e sem otimização do Next
        <img
          src={urlDoAvatar(src, tamanho)}
          alt=""
          width={tamanho}
          height={tamanho}
          decoding="async"
          loading={carregamento}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : null}
    </span>
  );
}
