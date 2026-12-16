'use client';

import {
  createContext,
  useActionState,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import type { Papel } from '@blog/shared/auth';
import type { Pessoa } from '@blog/shared/papeis';
import { mudarPapel, mudarPublicacao, type ResultadoAcao } from '@/app/admin/papeis/actions';
import { Avatar } from '@/components/conta/avatar';
import { Button } from '@/components/ui/button';
import {
  confirmacaoDe,
  estadoDaPublicacao,
  linhaDoCargo,
  mensagemErro,
  textoBloqueioIndisponivel,
  textoUnicoAdmin,
  type AcaoPainel,
} from '@/lib/admin';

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

export type Etapa = { tipo: 'gerenciar' } | { tipo: 'confirmar'; acao: AcaoPainel };

// Esc não fecha o diálogo enquanto a mudança está sendo salva (UI-SPEC "Diálogos").
export function aoCancelar(evento: { preventDefault: () => void }, pendente: boolean): void {
  if (pendente) evento.preventDefault();
}

type ViewProps = {
  pessoa: Pessoa;
  souEu: boolean;
  unicoAdmin: boolean;
  etapa: Etapa;
  escolha: Papel;
  pendente: boolean;
  // Frase de erro da confirmação, já montada (`role="alert"`).
  erro: string | null;
  dialogoRef: Ref<HTMLDialogElement>;
  // Ação do formulário da confirmação (a Server Action da etapa).
  acionar: (formData: FormData) => void;
  onEscolher: (papel: Papel) => void;
  onConfirmar: (acao: AcaoPainel) => void;
  onVoltar: () => void;
  onFechar: () => void;
  onClose: () => void;
};

// A casca do diálogo, sem estado: tudo chega por props, para os testes de unidade (ambiente `node`, sem
// DOM) olharem o HTML de cada situação.
export function DialogoView({
  pessoa,
  souEu,
  unicoAdmin,
  etapa,
  escolha,
  pendente,
  erro,
  dialogoRef,
  acionar,
  onEscolher,
  onConfirmar,
  onVoltar,
  onFechar,
  onClose,
}: ViewProps) {
  const tituloId = useId();
  const textoId = useId();
  const notaId = useId();
  const ultimoAdmin = unicoAdmin && pessoa.papel === 'admin';
  const confirmando = etapa.tipo === 'confirmar';

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby={tituloId}
      aria-describedby={confirmando ? textoId : undefined}
      aria-busy={pendente ? true : undefined}
      data-testid="dialogo-gerenciar"
      onCancel={(evento) => aoCancelar(evento, pendente)}
      onClose={onClose}
      className="bg-card text-card-foreground border-border m-auto w-[calc(100%-32px)] max-w-140 rounded-md border p-6 backdrop:bg-black/60 sm:p-8 light:shadow-folha"
    >
      {etapa.tipo === 'confirmar' ? (
        <Confirmacao
          etapa={etapa}
          pessoa={pessoa}
          souEu={souEu}
          pendente={pendente}
          erro={erro}
          tituloId={tituloId}
          textoId={textoId}
          acionar={acionar}
          onVoltar={onVoltar}
        />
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
                {linhaDoCargo(pessoa)}
              </span>
            </div>
          </div>

          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={ultimoAdmin ? notaId : undefined}
          >
            <legend className="text-label mb-2">Papel no blog</legend>
            {OPCOES.map((opcao) => {
              const desabilitada = ultimoAdmin && opcao.valor !== 'admin';
              return (
                <label
                  key={opcao.valor}
                  className="flex min-h-11 cursor-pointer items-start gap-3 py-1 has-disabled:cursor-not-allowed has-disabled:opacity-60"
                >
                  <input
                    type="radio"
                    name="papel-escolhido"
                    value={opcao.valor}
                    checked={escolha === opcao.valor}
                    disabled={desabilitada}
                    onChange={() => onEscolher(opcao.valor)}
                    className="accent-primary mt-1 size-5 shrink-0"
                  />
                  <span className="flex flex-col">
                    <span className="text-body font-bold">{opcao.titulo}</span>
                    <span className="text-label text-muted-foreground font-normal">
                      {opcao.descricao}
                    </span>
                  </span>
                </label>
              );
            })}
            {ultimoAdmin && (
              <p
                id={notaId}
                role="note"
                className="border-destructive text-label border-l-2 py-2 pl-4 font-normal"
              >
                {textoUnicoAdmin(pessoa.nome, souEu)}
              </p>
            )}
            <div>
              <Button
                type="button"
                size="sm"
                disabled={escolha === pessoa.papel}
                onClick={() => onConfirmar({ tipo: 'papel', para: escolha })}
              >
                Mudar papel
              </Button>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-label mb-2">Publicação</legend>
            <p className="text-body">{estadoDaPublicacao(pessoa)}</p>
            <Bloqueio pessoa={pessoa} onConfirmar={onConfirmar} />
          </fieldset>

          <div className="flex justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={onFechar}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}

// Bloquear só vale para quem não é moderador nem admin (D-08); sem o cargo do clã e sem bloqueio, bloquear
// não mudaria nada, então a seção mostra só o texto.
function Bloqueio({
  pessoa,
  onConfirmar,
}: {
  pessoa: Pessoa;
  onConfirmar: (acao: AcaoPainel) => void;
}) {
  if (pessoa.papel !== 'none') {
    return (
      <>
        <div>
          <Button type="button" variant="destructive" size="sm" disabled>
            Bloquear publicação
          </Button>
        </div>
        <p className="text-label text-muted-foreground font-normal">
          {textoBloqueioIndisponivel(pessoa.papel)}
        </p>
      </>
    );
  }
  if (pessoa.publicacao === 'bloqueada') {
    return (
      <div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onConfirmar({ tipo: 'publicacao', bloquear: false })}
        >
          Desbloquear publicação
        </Button>
      </div>
    );
  }
  if (pessoa.publicacao === 'sem_permissao') return null;
  return (
    <div>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => onConfirmar({ tipo: 'publicacao', bloquear: true })}
      >
        Bloquear publicação
      </Button>
    </div>
  );
}

function Confirmacao({
  etapa,
  pessoa,
  souEu,
  pendente,
  erro,
  tituloId,
  textoId,
  acionar,
  onVoltar,
}: {
  etapa: Extract<Etapa, { tipo: 'confirmar' }>;
  pessoa: Pessoa;
  souEu: boolean;
  pendente: boolean;
  erro: string | null;
  tituloId: string;
  textoId: string;
  acionar: (formData: FormData) => void;
  onVoltar: () => void;
}) {
  const confirmacao = confirmacaoDe(etapa.acao, pessoa, { souEu });
  return (
    <div className="flex flex-col gap-6">
      <h2 id={tituloId} className="text-heading font-sans font-bold [overflow-wrap:anywhere]">
        {confirmacao.titulo}
      </h2>
      <p id={textoId} className="text-body">
        {confirmacao.texto}
      </p>
      {erro && (
        <p role="alert" className="border-destructive text-body border-l-2 py-2 pl-4">
          {erro}
        </p>
      )}
      <form action={acionar} className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-end">
        <input type="hidden" name="pessoaId" value={pessoa.id} />
        {etapa.acao.tipo === 'papel' ? (
          <>
            <input type="hidden" name="papel" value={etapa.acao.para} />
            <input type="hidden" name="papelAnterior" value={pessoa.papel} />
          </>
        ) : (
          <input type="hidden" name="bloqueada" value={String(etapa.acao.bloquear)} />
        )}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          autoFocus
          disabled={pendente}
          onClick={onVoltar}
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
  );
}

type AcaoDoServidor = (
  anterior: ResultadoAcao | null,
  formData: FormData,
) => Promise<ResultadoAcao>;

// Uma Server Action ligada ao estado do diálogo. Sucesso chama `aoConcluir`; a falha fica em `falha` até a
// pessoa voltar (`dispensar`) ou tentar de novo (uma resposta nova é outro objeto).
function useAcao(acao: AcaoDoServidor, aoConcluir: (mensagem: string) => void) {
  const [dispensado, setDispensado] = useState<ResultadoAcao | null>(null);
  const [estado, acionar, pendente] = useActionState(
    async (anterior: ResultadoAcao | null, formData: FormData) => {
      const resultado = await acao(anterior, formData);
      if (resultado.irPara) window.location.assign(resultado.irPara);
      else if (resultado.ok) aoConcluir(resultado.mensagem);
      return resultado;
    },
    null,
  );
  // Com `irPara` a página está de saída: nada de erro piscando antes da navegação.
  const falha = estado && !estado.ok && !estado.irPara && estado !== dispensado ? estado : null;
  return { acionar, pendente, falha, dispensar: () => setDispensado(estado) };
}

type Props = { pessoa: Pessoa; souEu: boolean; unicoAdmin: boolean };

// `className` vai só para o botão "Gerenciar" (a 100% no card do celular); o diálogo não muda.
export function DialogoGerenciar({
  pessoa,
  souEu,
  unicoAdmin,
  className,
}: Props & { className?: string }) {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={gatilho}
        variant="secondary"
        size="sm"
        aria-label={`Gerenciar ${pessoa.nome}`}
        className={className}
        onClick={() => setAberto(true)}
      >
        Gerenciar
      </Button>
      {/* Só existe aberto: com 50 linhas não há 50 diálogos escondidos na página. */}
      {aberto && (
        <DialogoAberto
          pessoa={pessoa}
          souEu={souEu}
          unicoAdmin={unicoAdmin}
          aoFechar={() => {
            setAberto(false);
            gatilho.current?.focus();
          }}
        />
      )}
    </>
  );
}

function DialogoAberto({ pessoa, souEu, unicoAdmin, aoFechar }: Props & { aoFechar: () => void }) {
  const { publicar } = useContext(ResultadoContexto);
  const elemento = useRef<HTMLDialogElement | null>(null);
  const jaAbriu = useRef(false);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: 'gerenciar' });
  const [escolha, setEscolha] = useState<Papel>(pessoa.papel);

  const concluir = (mensagem: string) => {
    publicar(mensagem);
    elemento.current?.close();
  };
  // Modal nativo: foco preso, Esc e fundo inerte sem pacote. Abre uma vez só, na montagem: com a ref estável o
  // React não a chama de novo a cada render (um render entre `close()` e a remoção reabriria o diálogo).
  const montar = useCallback((el: HTMLDialogElement | null) => {
    elemento.current = el;
    if (el && !el.open && !jaAbriu.current) {
      jaAbriu.current = true;
      el.showModal();
    }
  }, []);
  const papel = useAcao(mudarPapel, concluir);
  const publicacao = useAcao(mudarPublicacao, concluir);

  const confirmando = etapa.tipo === 'confirmar' ? etapa.acao : null;
  const emAndamento = confirmando?.tipo === 'publicacao' ? publicacao : papel;
  const falha = confirmando ? emAndamento.falha : null;

  return (
    <DialogoView
      pessoa={pessoa}
      souEu={souEu}
      unicoAdmin={unicoAdmin}
      etapa={etapa}
      escolha={escolha}
      pendente={papel.pendente || publicacao.pendente}
      erro={falha ? mensagemErro(falha.status, falha.codigo, pessoa.nome) : null}
      dialogoRef={montar}
      acionar={emAndamento.acionar}
      onEscolher={setEscolha}
      onConfirmar={(acao) => setEtapa({ tipo: 'confirmar', acao })}
      onVoltar={() => {
        papel.dispensar();
        publicacao.dispensar();
        setEtapa({ tipo: 'gerenciar' });
      }}
      onFechar={() => elemento.current?.close()}
      onClose={aoFechar}
    />
  );
}
