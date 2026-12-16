'use client';

import { startTransition, useActionState, useState, type FormEvent } from 'react';
import type { CargoDiscord } from '@blog/shared/insignias';
import { salvarInsignias, type ResultadoAcao } from '@/app/admin/papeis/actions';
import { PreviaInsignia } from '@/components/conta/insignia';
import { Button } from '@/components/ui/button';
import { Opcao } from '@/components/ui/campos';
import { ERRO_GENERICO } from '@/lib/admin';
import { corDaInsignia } from '@/lib/contrast';

// As marcas de cada cargo (UI-SPEC S8): "Dá o papel de membro" quando o cargo está em
// `DISCORD_MEMBER_ROLE_IDS` e "Cor ajustada para leitura" quando o ajuste mudou a cor em algum dos temas.
export function marcasDoCargo(cargo: Pick<CargoDiscord, 'cor' | 'daMembro'>): string[] {
  const marcas: string[] = [];
  if (cargo.daMembro) marcas.push('Dá o papel de membro');
  const ajustada = (['dark', 'light'] as const).some((tema) => {
    const cor = corDaInsignia(cargo.cor, tema);
    return 'ajustada' in cor && cor.ajustada;
  });
  if (ajustada) marcas.push('Cor ajustada para leitura');
  return marcas;
}

type ViewProps = {
  cargos: CargoDiscord[];
  pendente: boolean;
  // `role="status"` com a frase de sucesso, ou `role="alert"` com a falha genérica (as caixas ficam como estão).
  mensagem: string | null;
  falha: boolean;
  aoEnviar?: (evento: FormEvent<HTMLFormElement>) => void;
  aoMudar?: () => void;
};

// Sem estado, tudo por props, para testar cada situação em Vitest (ambiente node, sem DOM).
export function FormInsigniasView({
  cargos,
  pendente,
  mensagem,
  falha,
  aoEnviar,
  aoMudar,
}: ViewProps) {
  return (
    <form onSubmit={aoEnviar} onChange={aoMudar} className="flex flex-col gap-4">
      <ul data-testid="lista-insignias" className="flex flex-col">
        {cargos.map((cargo) => {
          const marcas = marcasDoCargo(cargo);
          const idMarcas = `marcas-${cargo.id}`;
          return (
            <li
              key={cargo.id}
              className="border-border flex min-h-13 flex-wrap items-center gap-x-4 gap-y-1 border-b py-1"
            >
              <Opcao
                tipo="checkbox"
                name="visivel"
                value={cargo.id}
                defaultChecked={cargo.visivel}
                aria-label={`Mostrar ${cargo.nome} como insígnia`}
                aria-describedby={marcas.length > 0 ? idMarcas : undefined}
                rotulo={<PreviaInsignia nome={cargo.nome} cor={cargo.cor} />}
              />
              {marcas.length > 0 && (
                <span id={idMarcas} className="text-label text-muted-foreground font-normal">
                  {marcas.join(' · ')}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" disabled={pendente}>
          {pendente ? 'Salvando…' : 'Salvar insígnias'}
        </Button>
        <div role="status" className="text-body">
          {mensagem}
        </div>
      </div>
      {falha && (
        <p role="alert" className="text-body">
          {ERRO_GENERICO}
        </p>
      )}
    </form>
  );
}

// A aba Insígnias (D-15, D-16): uma caixa por cargo do servidor. As caixas são não controladas e o envio não
// passa pelo `action` do formulário: o React 19 limpa o formulário depois de uma ação, e uma falha deve
// deixar as caixas como a pessoa as deixou.
export function FormInsignias({ cargos }: { cargos: CargoDiscord[] }) {
  const [dispensado, setDispensado] = useState<ResultadoAcao | null>(null);
  const [estado, acionar, pendente] = useActionState(
    async (anterior: ResultadoAcao | null, formData: FormData): Promise<ResultadoAcao> => {
      let resultado: ResultadoAcao;
      try {
        resultado = await salvarInsignias(anterior, formData);
      } catch {
        // A chamada ao servidor caiu (rede, prazo do Next): a mesma falha genérica, sem derrubar a tela.
        resultado = { ok: false };
      }
      if (resultado.irPara) window.location.assign(resultado.irPara);
      return resultado;
    },
    null,
  );

  function aoEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    startTransition(() => acionar(dados));
  }

  // Mexer numa caixa depois de salvar faz a frase velha ("Insígnias salvas") sair da tela.
  const visivel = estado !== null && estado !== dispensado && !estado.irPara ? estado : null;
  return (
    <FormInsigniasView
      cargos={cargos}
      pendente={pendente}
      mensagem={visivel?.ok ? visivel.mensagem : null}
      falha={visivel !== null && !visivel.ok}
      aoEnviar={aoEnviar}
      aoMudar={() => setDispensado(estado)}
    />
  );
}
