import Link from 'next/link';

// Falha ao carregar o painel (API acordando, prazo ou 5xx): diz o que fazer e nunca mostra conteúdo.
// O "Recarregar" volta para a própria rota; a página é dinâmica, então busca tudo de novo.
export function ErroPainel() {
  return (
    <div className="flex flex-col items-start gap-4">
      <p role="alert" className="text-body">
        Não deu para carregar o painel agora. A API pode estar acordando; recarregue em um minuto.
      </p>
      <Link href="/admin/papeis" className="text-link text-body underline underline-offset-4">
        Recarregar
      </Link>
    </div>
  );
}
