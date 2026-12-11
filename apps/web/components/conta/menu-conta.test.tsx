import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { MeResponse } from '@blog/shared/auth';
import type { SessaoWeb, SessaoWebLogada } from '@/lib/sessao';
import { ContaItens } from './menu-conta';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const ME: MeResponse = {
  perfil: {
    handle: 'maria',
    nome: 'Maria',
    avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
  },
  papel: 'none',
  membro: true,
  podePublicar: true,
  temPerfilPublico: true,
};

function html(sessao: SessaoWebLogada): string {
  return renderToStaticMarkup(<ContaItens sessao={sessao} />);
}

function confirmada(parcial: Partial<MeResponse>): SessaoWeb & { estado: 'logado' } {
  return { estado: 'logado', confirmada: true, me: { ...ME, ...parcial } };
}

describe('ContaItens: sessão não confirmada (D-30)', () => {
  const out = html({
    estado: 'logado',
    confirmada: false,
    nome: 'Maria da Conta',
    avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
    handle: 'maria',
  });

  it('mostra nome e avatar e só o item Sair', () => {
    expect(out).toContain('Maria da Conta');
    expect(out).toContain('cdn.discordapp.com');
    expect(out).toContain('Sair');
    expect(out).toContain('action="/api/sair"');
    expect(out).toContain('method="post"');
  });

  it('nunca mostra linha de papel, Meu perfil nem Papéis', () => {
    expect(out).not.toMatch(/Admin|Moderador|Membro do clã|Ainda não reconhecido/);
    expect(out).not.toContain('Meu perfil');
    expect(out).not.toContain('Papéis');
    expect(out).not.toContain('<a ');
  });
});

describe('ContaItens: sessão confirmada (D-13, D-19)', () => {
  it('membro: linha "Membro do clã", Meu perfil e Sair, sem Papéis', () => {
    const out = html(confirmada({}));
    expect(out).toContain('Membro do clã');
    expect(out).toContain('href="/membros/@maria"');
    expect(out).not.toContain('Papéis');
    expect(out).toContain('Sair');
  });

  it('admin: "Admin" e Papéis para /admin/papeis', () => {
    const out = html(confirmada({ papel: 'admin' }));
    expect(out).toContain('Admin');
    expect(out).toContain('href="/admin/papeis"');
  });

  it('moderador: "Moderador" e sem Papéis', () => {
    const out = html(confirmada({ papel: 'moderator' }));
    expect(out).toContain('Moderador');
    expect(out).not.toContain('Papéis');
  });

  it('usuário comum: "Ainda não reconhecido como membro" e só Sair', () => {
    const out = html(confirmada({ membro: false, temPerfilPublico: false }));
    expect(out).toContain('Ainda não reconhecido como membro');
    expect(out).not.toContain('Meu perfil');
    expect(out).not.toContain('<a ');
    expect(out).toContain('Sair');
  });

  it('o Sair é um botão submit no formulário POST /api/sair, sem role="menu"', () => {
    const out = html(confirmada({}));
    expect(out).toMatch(
      /<form[^>]*method="post"[^>]*action="\/api\/sair"|<form[^>]*action="\/api\/sair"[^>]*method="post"/,
    );
    expect(out).toContain('type="submit"');
    expect(out).not.toContain('role="menu"');
  });
});
