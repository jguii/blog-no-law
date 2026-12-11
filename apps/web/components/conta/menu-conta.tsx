'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Avatar } from '@/components/conta/avatar';
import { BotaoEntrar } from '@/components/conta/botao-entrar';
import { ChevronDownIcon } from '@/components/icons';
import { escapeClosesMenu } from '@/components/mobile-menu';
import { navItemClassName } from '@/lib/nav';
import { sessaoWebSchema, type SessaoWeb, type SessaoWebLogada } from '@/lib/sessao';
import { cn } from '@/lib/utils';

const DESLOGADO: SessaoWeb = { estado: 'deslogado' };

// Uma promessa por carregamento da página (D-22): todos os componentes de conta dividem a mesma
// resposta de `GET /api/sessao`. Erro de rede ou resposta fora do contrato é "deslogado".
let promessa: Promise<SessaoWeb> | null = null;

function carregarSessao(): Promise<SessaoWeb> {
  promessa ??= fetch('/api/sessao', { cache: 'no-store' })
    .then((resposta) => resposta.json() as Promise<unknown>)
    .then((corpo) => {
      const lido = sessaoWebSchema.safeParse(corpo);
      return lido.success ? lido.data : DESLOGADO;
    })
    .catch(() => DESLOGADO);
  return promessa;
}

// `null` enquanto não se sabe (o servidor sempre renderiza esse estado: o layout é estático).
export function useSessao(): SessaoWeb | null {
  const [sessao, setSessao] = useState<SessaoWeb | null>(null);
  useEffect(() => {
    let ativo = true;
    void carregarSessao().then((resultado) => {
      if (ativo) setSessao(resultado);
    });
    return () => {
      ativo = false;
    };
  }, []);
  return sessao;
}

export function nomeDe(sessao: SessaoWebLogada): string {
  return sessao.confirmada ? sessao.me.perfil.nome : sessao.nome;
}

export function avatarDe(sessao: SessaoWebLogada): string | null {
  return sessao.confirmada ? sessao.me.perfil.avatarUrl : sessao.avatarUrl;
}

// Só a sessão confirmada diz o papel (D-30): a não confirmada nunca ganha linha de papel.
export function linhaDePapel(sessao: SessaoWebLogada): string | null {
  if (!sessao.confirmada) return null;
  if (sessao.me.papel === 'admin') return 'Admin';
  if (sessao.me.papel === 'moderator') return 'Moderador';
  return sessao.me.membro ? 'Membro do clã' : 'Ainda não reconhecido como membro';
}

function BotaoSair() {
  const [pendente, setPendente] = useState(false);
  return (
    <form method="post" action="/api/sair" onSubmit={() => setPendente(true)}>
      <button
        type="submit"
        data-testid="item-sair"
        disabled={pendente}
        className={cn(
          navItemClassName({ variant: 'panel', active: false }),
          'cursor-pointer disabled:opacity-50',
        )}
      >
        {pendente ? 'Saindo…' : 'Sair'}
      </button>
    </form>
  );
}

// Conteúdo do menu (D-13, D-19): mostra só o que existe. Identidade, `<hr>` e a lista de itens.
export function ContaItens({
  sessao,
  onNavigate,
}: {
  sessao: SessaoWebLogada;
  onNavigate?: () => void;
}) {
  const papel = linhaDePapel(sessao);
  const me = sessao.confirmada ? sessao.me : null;
  return (
    <>
      <div className="flex items-center gap-3 p-2">
        <Avatar src={avatarDe(sessao)} nome={nomeDe(sessao)} tamanho={32} />
        <div className="min-w-0 text-label">
          <p className="font-bold [overflow-wrap:anywhere]">{nomeDe(sessao)}</p>
          {papel ? <p className="text-muted-foreground">{papel}</p> : null}
        </div>
      </div>
      <hr className="my-2 border-border" />
      <ul className="flex flex-col gap-1">
        {me?.temPerfilPublico ? (
          <li>
            <Link
              href={`/membros/@${me.perfil.handle}`}
              onClick={onNavigate}
              className={navItemClassName({ variant: 'panel', active: false })}
            >
              Meu perfil
            </Link>
          </li>
        ) : null}
        {me?.papel === 'admin' ? (
          <li>
            <Link
              href="/admin/papeis"
              onClick={onNavigate}
              className={navItemClassName({ variant: 'panel', active: false })}
            >
              Papéis
            </Link>
          </li>
        ) : null}
        <li>
          <BotaoSair />
        </li>
      </ul>
    </>
  );
}

// Conta no header (D-22). Desconhecido: espaço reservado de 44x44 sem salto de layout. Deslogado:
// "Entrar com Discord". Logado: gatilho com avatar, nome e chevron que abre o menu. É um disclosure
// como o ☰, sem papel ARIA de menu.
export function MenuConta() {
  const sessao = useSessao();
  const [aberto, setAberto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement>(null);
  const painelId = useId();

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(event: KeyboardEvent) {
      if (escapeClosesMenu(event.key, raiz.current, document.activeElement)) {
        setAberto(false);
        gatilho.current?.focus();
      }
    }
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberto]);

  if (sessao === null) {
    return (
      <div data-testid="conta-reservada" className="flex size-11 items-center justify-center">
        <span aria-hidden="true" className="size-8 rounded-full bg-accent" />
      </div>
    );
  }
  if (sessao.estado === 'deslogado') return <BotaoEntrar variante="faixa" />;

  return (
    <div ref={raiz} className="relative">
      <button
        type="button"
        ref={gatilho}
        data-testid="menu-conta"
        aria-expanded={aberto}
        aria-controls={painelId}
        onClick={() => setAberto((atual) => !atual)}
        className={cn(
          'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-1 text-label font-bold text-foreground hover:bg-accent',
          aberto && 'bg-accent',
        )}
      >
        <Avatar src={avatarDe(sessao)} nome={nomeDe(sessao)} tamanho={32} />
        <span className="sr-only">Menu da conta: </span>
        <span className="sr-only max-w-40 truncate lg:not-sr-only">{nomeDe(sessao)}</span>
        <ChevronDownIcon />
      </button>
      <div
        id={painelId}
        data-testid="menu-conta-painel"
        hidden={!aberto}
        className="absolute top-full right-0 z-30 mt-2 w-64 rounded-md border-2 border-border bg-panel p-2"
      >
        <ContaItens sessao={sessao} onNavigate={() => setAberto(false)} />
      </div>
    </div>
  );
}
