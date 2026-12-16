'use client';

import { useActionState, type ReactNode } from 'react';
import { ressincronizar, type ResultadoRessincronizar } from '@/app/admin/papeis/actions';
import { Button } from '@/components/ui/button';
import { mensagemSincronizacao } from '@/lib/admin';
import { cn } from '@/lib/utils';

// Botão "Ressincronizar" e a resposta logo abaixo (UI-SPEC S7, D-02): `role="status"` para as respostas
// normais, `role="alert"` na falha. `legenda` é a frase da última conferência geral, que mora no layout
// (servidor) e fica à esquerda da linha. Enquanto roda, o botão fica desabilitado (T-03-50).
export function BotaoRessincronizar({ legenda }: { legenda: ReactNode }) {
  const [estado, acionar, pendente] = useActionState(async (): Promise<ResultadoRessincronizar> => {
    let resultado: ResultadoRessincronizar;
    try {
      resultado = await ressincronizar();
    } catch {
      // A chamada ao servidor caiu (rede, prazo do Next): a rodada pode seguir na API; a linha de última
      // conferência mostra o resultado real ao recarregar.
      resultado = { ok: false };
    }
    // Sessão expirada ou papel perdido: página nova, como no diálogo (o header e o aviso se atualizam).
    if (!resultado.ok && resultado.irPara) window.location.assign(resultado.irPara);
    return resultado;
  }, null);

  const saindo = estado !== null && !estado.ok && estado.irPara !== undefined;
  const mensagem = estado && !pendente && !saindo ? mensagemSincronizacao(estado) : null;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {legenda}
        <form action={acionar} className="flex flex-col sm:block">
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            aria-label="Ressincronizar com o Discord"
            data-testid="ressincronizar"
            disabled={pendente}
          >
            {pendente ? 'Ressincronizando…' : 'Ressincronizar'}
          </Button>
        </form>
      </div>
      <div role="status" className={cn('text-body', mensagem && 'mt-3')}>
        {mensagem && !mensagem.alerta ? mensagem.texto : null}
      </div>
      {mensagem?.alerta && (
        <p role="alert" className="text-body mt-3">
          {mensagem.texto}
        </p>
      )}
    </div>
  );
}
