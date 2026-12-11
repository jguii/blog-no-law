import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BotaoEntrar } from '@/components/conta/botao-entrar';
import { ReadingPage } from '@/components/reading-page';
import { caminhoSeguro } from '@/lib/safe-next';
import { sessaoVerificada } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Entrar', robots: { index: false, follow: false } };

// Depende da sessão e da query: montada a cada requisição.
export const dynamic = 'force-dynamic';

// Frases exatas da tabela "Erros do login" da UI-SPEC; um `erro` fora daqui não mostra bloco.
const ERROS: Record<string, string> = {
  cancelado: 'Você cancelou a entrada no Discord. Quando quiser, é só tentar de novo.',
  falha:
    'Não deu para entrar agora: o Discord ou o nosso servidor não respondeu. Tente de novo em alguns minutos.',
  sessao: 'A sua sessão expirou. Entre de novo para continuar de onde parou.',
  limite: 'Muitas tentativas em pouco tempo. Espere um minuto e tente de novo.',
};

type EntrarProps = {
  searchParams: Promise<{ erro?: string | string[]; next?: string | string[] }>;
};

export default async function EntrarPage({ searchParams }: EntrarProps) {
  const params = await searchParams;
  const next = caminhoSeguro(typeof params.next === 'string' ? params.next : undefined);
  const erro =
    typeof params.erro === 'string' && Object.hasOwn(ERROS, params.erro)
      ? ERROS[params.erro]
      : undefined;

  if (await sessaoVerificada()) redirect(next);

  return (
    <ReadingPage id="titulo-entrar" title="Entrar">
      <p>
        Para ler o blog não precisa entrar. A conta serve para o clã publicar e, em breve, para todo
        mundo comentar e reagir.
      </p>
      {erro && (
        <div role="alert" className="border-destructive my-6 rounded-md border-2 p-4">
          {erro}
        </div>
      )}
      <p>
        <BotaoEntrar variante="pagina" next={next} />
      </p>
      <p className="text-label text-muted-foreground font-normal">
        O blog usa do Discord só o seu ID, o @, o apelido, o avatar e os cargos no servidor do clã.
        Saiba mais na <Link href="/privacidade">Privacidade</Link>.
      </p>
    </ReadingPage>
  );
}
