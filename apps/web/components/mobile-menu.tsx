'use client';

import { useEffect, useRef, useState } from 'react';
import { BotaoEntrar } from '@/components/conta/botao-entrar';
import { ContaItens, useSessao } from '@/components/conta/menu-conta';
import { CloseIcon, MenuIcon } from '@/components/icons';
import { NavLinks } from '@/components/nav-links';
import type { SessaoWeb } from '@/lib/sessao';

type MobileMenuProps = {
  // Id do painel, ligado ao botão por `aria-controls`. Só uma instância por página deve usar o
  // padrão: a pré-visualização do `/kit` passa outro id.
  panelId?: string;
};

// Altura da faixa (padding 8+8, linha de 44px e traço de pincel de 10px): o painel rola dentro do
// que sobra da janela, para um celular deitado não cortar o último item.
const PANEL_MAX_HEIGHT = 'max-h-[calc(100dvh-4.375rem)]';

// Esc só vale quando o foco está dentro do contêiner do menu (faixa): com o foco em outro ponto
// da página, ele não fecha o painel nem leva o foco de volta ao ☰ (IN-02).
export function escapeClosesMenu(key: string, root: Element | null, active: Node | null): boolean {
  return key === 'Escape' && root !== null && active !== null && root.contains(active);
}

// Seção "Sua conta" do painel (D-22): abaixo de 768px toda a conta mora aqui. Desconhecido: bloco de 52px
// vazio (sem salto); deslogado: "Entrar com Discord" de largura total; logado: a identidade e os mesmos
// itens do menu da conta. Só entra no DOM com o painel aberto, para o desktop não ter dois menus de conta.
export function ContaNoPainel({
  sessao,
  onNavigate,
}: {
  sessao: SessaoWeb | null;
  onNavigate?: () => void;
}) {
  return (
    <>
      <hr className="my-2 border-t border-border" />
      <section aria-label="Sua conta" data-testid="menu-conta-painel">
        {sessao === null ? (
          <div aria-hidden="true" className="h-13" />
        ) : sessao.estado === 'deslogado' ? (
          <BotaoEntrar variante="painel" />
        ) : (
          <ContaItens sessao={sessao} onNavigate={onNavigate} />
        )}
      </section>
    </>
  );
}

function ContaDoPainel({ onNavigate }: { onNavigate: () => void }) {
  return <ContaNoPainel sessao={useSessao()} onNavigate={onNavigate} />;
}

// Menu sanduíche do celular (D-10, D-23): um disclosure, não um diálogo. O botão ☰ (44x44) abre um
// painel logo abaixo da faixa; o painel não é modal, então não trava foco nem rolagem. Nasce
// fechado no HTML do servidor (atributo `hidden`) e só existe abaixo de 768px (`md:hidden`).
// O painel se posiciona contra o <header> (o `relative` mais próximo), por isso nada entre os dois
// pode ser posicionado.
export function MobileMenu({ panelId = 'menu-principal' }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Esc fecha e devolve o foco ao ☰ (onde o visitante estava antes de abrir), mas só com o foco
  // dentro da faixa (o <header> que contém o menu) ou do próprio menu.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      const container = rootRef.current?.closest('header') ?? rootRef.current;
      if (escapeClosesMenu(event.key, container, document.activeElement)) {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Alargar a janela para 768px ou mais troca o ☰ pelas pílulas: o painel fecha para não voltar
  // aberto ao estreitar de novo.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 768px)');
    function onChange(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  return (
    <div ref={rootRef} className="md:hidden">
      <button
        type="button"
        ref={buttonRef}
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Menu"
        className="inline-flex size-11 items-center justify-center rounded-full border-2 border-border bg-transparent text-foreground hover:bg-accent"
      >
        {open ? <CloseIcon /> : <MenuIcon />}
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`absolute inset-x-0 top-full z-30 overflow-y-auto border-b-2 border-border bg-panel px-4 py-2 ${PANEL_MAX_HEIGHT}`}
      >
        <nav aria-label="Principal">
          <NavLinks variant="panel" onNavigate={() => setOpen(false)} />
        </nav>
        {open ? <ContaDoPainel onNavigate={() => setOpen(false)} /> : null}
      </div>
    </div>
  );
}
