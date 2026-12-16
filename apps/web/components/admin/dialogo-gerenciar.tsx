'use client';

import {
  createContext,
  useActionState,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Papel } from '@blog/shared/auth';
import type { Pessoa } from '@blog/shared/papeis';
import { mudarPapel, type ResultadoAcao } from '@/app/admin/papeis/actions';
import { Avatar } from '@/components/conta/avatar';
import { Button } from '@/components/ui/button';

// Mensagem do resultado da última ação (UI-SPEC S10): o diálogo publica, a lista mostra acima da tabela.
const ResultadoContexto = createContext<{
  mensagem: string | null;
  publicar: (mensagem: string) => void;
}>({ mensagem: null, publicar: () => undefined });

export function ResultadoPainelProvider({ children }: { children: ReactNode }) {
  const [mensagem, setMensagem] = useState<string | null>(null);
  const valor = useMemo(() => ({ mensagem, publicar: setMensagem }), [mensagem]);
  return <ResultadoContexto value={valor}>{children}</ResultadoContexto>;
}

export function MensagemResultado() {
  const { mensagem } = useContext(ResultadoContexto);
  return (
    <div role="status" className="text-body">
      {mensagem}
    </div>
  );
}

// "Membro" nunca é opção: vem sempre do cargo do Discord (D-07).
const OPCOES: { valor: Papel; titulo: string; descricao: string }[] = [
  {
    valor: 'none',
    titulo: 'Sem papel extra',
    descricao:
      'Segue o cargo do Discord: membro se tiver o cargo do clã, usuário comum se não tiver.',
  },
  {
    valor: 'moderator',
    titulo: 'Moderador',
    descricao:
      'Publica mesmo sem o cargo do clã. As ferramentas de moderação chegam junto com os posts.',
  },
  {
    valor: 'admin',
    titulo: 'Admin',
    descricao: 'Tudo do moderador, mais este painel de papéis e a escolha das insígnias.',
  },
];

const DATA = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeZone: 'America/Sao_Paulo',
});

function linhaDeEstado(pessoa: Pessoa): string {
  if (!pessoa.conferido) return 'Cargo do clã ainda não conferido';
  const cargo = pessoa.membro ? 'Tem o cargo do clã' : 'Não tem o cargo do clã';
  return pessoa.ultimaConferencia
    ? `${cargo} · conferido em ${DATA.format(new Date(pessoa.ultimaConferencia))}`
    : cargo;
}

function confirmacaoDe(nome: string, papel: Papel) {
  if (papel === 'moderator') {
    return {
      titulo: `Tornar ${nome} moderador?`,
      texto: `${nome} vai poder publicar mesmo sem o cargo do clã e recebe as ferramentas de moderação quando elas chegarem.`,
      botao: 'Sim, tornar moderador',
      estilo: 'primary' as const,
    };
  }
  if (papel === 'admin') {
    return {
      titulo: `Tornar ${nome} admin?`,
      texto: 'Admin muda o papel de qualquer pessoa, inclusive o seu, e escolhe as insígnias.',
      botao: 'Sim, tornar admin',
      estilo: 'primary' as const,
    };
  }
  return {
    titulo: `Mudar o papel de ${nome}?`,
    texto: `${nome} volta a seguir só o cargo do Discord.`,
    botao: 'Sim, mudar',
    estilo: 'primary' as const,
  };
}

type Props = { pessoa: Pessoa; souEu: boolean };

export function DialogoGerenciar({ pessoa }: Props) {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);
  const abrirModal = (el: HTMLDialogElement | null) => {
    if (el && !el.open) el.showModal();
  };
  return (
    <>
      <Button
        ref={gatilho}
        variant="secondary"
        size="sm"
        aria-label={`Gerenciar ${pessoa.nome}`}
        onClick={() => setAberto(true)}
      >
        Gerenciar
      </Button>
      {aberto && (
        <Conteudo
          pessoa={pessoa}
          dialogoRef={abrirModal}
          aoFechar={() => {
            setAberto(false);
            gatilho.current?.focus();
          }}
        />
      )}
    </>
  );
}

function Conteudo({
  pessoa,
  dialogoRef,
  aoFechar,
}: {
  pessoa: Pessoa;
  dialogoRef: (el: HTMLDialogElement | null) => void;
  aoFechar: () => void;
}) {
  const { publicar } = useContext(ResultadoContexto);
  const elemento = useRef<HTMLDialogElement | null>(null);
  const tituloId = useId();
  const textoId = useId();
  const [escolha, setEscolha] = useState<Papel>(pessoa.papel);
  const [confirmando, setConfirmando] = useState(false);
  const [dispensado, setDispensado] = useState<ResultadoAcao | null>(null);

  const [estado, acionar, pendente] = useActionState(
    async (anterior: ResultadoAcao | null, formData: FormData) => {
      const resultado = await mudarPapel(anterior, formData);
      if (resultado.ok) {
        publicar(resultado.mensagem);
        elemento.current?.close();
      }
      return resultado;
    },
    null,
  );
  const erro = estado && !estado.ok && estado !== dispensado;
  const confirmacao = confirmacaoDe(pessoa.nome, escolha);

  return (
    <dialog
      ref={(el) => {
        elemento.current = el;
        dialogoRef(el);
      }}
      aria-labelledby={tituloId}
      aria-describedby={confirmando ? textoId : undefined}
      aria-busy={pendente}
      data-testid="dialogo-gerenciar"
      onCancel={(evento) => {
        if (pendente) evento.preventDefault();
      }}
      onClose={aoFechar}
      className="bg-card text-card-foreground border-border m-auto w-[calc(100%-32px)] max-w-140 rounded-md border p-6 backdrop:bg-black/60 sm:p-8 light:shadow-folha"
    >
      {confirmando ? (
        <div className="flex flex-col gap-6">
          <h2 id={tituloId} className="text-heading font-sans font-bold [overflow-wrap:anywhere]">
            {confirmacao.titulo}
          </h2>
          <p id={textoId} className="text-body">
            {confirmacao.texto}
          </p>
          {erro && (
            <p role="alert" className="border-destructive text-body border-l-2 py-2 pl-4">
              Não deu para salvar a mudança. Tente de novo; se continuar, a API pode estar acordando
              (leva até um minuto).
            </p>
          )}
          <form action={acionar} className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-end">
            <input type="hidden" name="pessoaId" value={pessoa.id} />
            <input type="hidden" name="papel" value={escolha} />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              autoFocus
              disabled={pendente}
              onClick={() => {
                setDispensado(estado);
                setConfirmando(false);
              }}
            >
              Voltar
            </Button>
            <Button
              type="submit"
              variant={confirmacao.estilo}
              size="sm"
              disabled={pendente}
              data-testid="confirmar-mudanca"
            >
              {pendente ? 'Salvando…' : confirmacao.botao}
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <h2 id={tituloId} className="text-heading font-sans font-bold [overflow-wrap:anywhere]">
            Gerenciar {pessoa.nome}
          </h2>
          <div className="flex items-center gap-2">
            <Avatar src={pessoa.avatarUrl} nome={pessoa.nome} handle={pessoa.handle} tamanho={32} />
            <div className="flex min-w-0 flex-col">
              <span className="text-label [overflow-wrap:anywhere]">{pessoa.nome}</span>
              <span className="text-label text-muted-foreground font-normal">@{pessoa.handle}</span>
              <span className="text-label text-muted-foreground font-normal">
                {linhaDeEstado(pessoa)}
              </span>
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-label mb-2">Papel no blog</legend>
            {OPCOES.map((opcao) => (
              <label
                key={opcao.valor}
                className="flex min-h-11 cursor-pointer items-start gap-3 py-1"
              >
                <input
                  type="radio"
                  name="papel-escolhido"
                  value={opcao.valor}
                  checked={escolha === opcao.valor}
                  onChange={() => setEscolha(opcao.valor)}
                  className="accent-primary mt-1 size-5 shrink-0"
                />
                <span className="flex flex-col">
                  <span className="text-body font-bold">{opcao.titulo}</span>
                  <span className="text-label text-muted-foreground font-normal">
                    {opcao.descricao}
                  </span>
                </span>
              </label>
            ))}
            <div>
              <Button
                type="button"
                size="sm"
                disabled={escolha === pessoa.papel}
                onClick={() => setConfirmando(true)}
              >
                Mudar papel
              </Button>
            </div>
          </fieldset>
          <div className="flex justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => elemento.current?.close()}
            >
              Fechar
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
