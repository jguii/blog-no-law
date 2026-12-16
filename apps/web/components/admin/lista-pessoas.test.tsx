import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Pessoa } from '@blog/shared/papeis';
import {
  CartoesPessoas,
  ContagemPessoas,
  FiltrosPessoas,
  PaginacaoPessoas,
  SemResultado,
  TabelaPessoas,
} from './lista-pessoas';

vi.mock('@/app/admin/papeis/actions', () => ({
  mudarPapel: vi.fn(),
  mudarPublicacao: vi.fn(),
}));

const PESSOA: Pessoa = {
  id: '7d1a1f0e-8f0e-4f7f-9d55-1e0a64bd2f10',
  handle: 'zeca',
  nome: 'Zeca da Silva',
  avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
  papel: 'none',
  membro: true,
  conferido: true,
  publicacao: 'liberada',
  ultimaConferencia: '2026-12-04T18:42:00.000Z',
  ultimaFalhou: false,
};

const ADMIN: Pessoa = {
  ...PESSOA,
  id: '0b5f4a9c-1c2d-4e3f-8a9b-7c6d5e4f3a21',
  handle: 'ana',
  nome: 'Ana Admin',
  papel: 'admin',
};

const FALHOU: Pessoa = {
  ...PESSOA,
  id: '3c1d9e2f-5a6b-4c7d-9e8f-0a1b2c3d4e5f',
  handle: 'nunca',
  nome: 'Nunca Conferida',
  membro: false,
  conferido: false,
  publicacao: 'sem_permissao',
  ultimaConferencia: null,
  ultimaFalhou: true,
};

const SEM_FILTRO = { q: '', papel: 'todos', pagina: 1 } as const;

describe('FiltrosPessoas (D-12): formulário GET que funciona sem JavaScript', () => {
  const html = renderToStaticMarkup(<FiltrosPessoas filtros={SEM_FILTRO} />);

  it('é um <form method="get" role="search"> que volta para a própria rota', () => {
    expect(html).toMatch(/<form[^>]*method="get"/);
    expect(html).toMatch(/<form[^>]*role="search"/);
    expect(html).not.toContain('action=');
  });

  it('tem a busca "Buscar por nome ou @", o select "Papel" e o botão "Filtrar pessoas"', () => {
    expect(html).toContain('>Buscar por nome ou @</label>');
    expect(html).toContain('name="q"');
    expect(html).toContain('>Papel</label>');
    expect(html).toContain('name="papel"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Filtrar pessoas<\/button>/);
  });

  it('o select tem as 6 opções da UI-SPEC, com os valores do contrato', () => {
    const opcoes = [
      ['todos', 'Todos os papéis'],
      ['admin', 'Admin'],
      ['moderator', 'Moderador'],
      ['membro', 'Membro'],
      ['comum', 'Usuário comum'],
      ['bloqueada', 'Publicação bloqueada'],
    ];
    for (const [valor, texto] of opcoes) {
      expect(html).toContain(`<option value="${valor}"`);
      expect(html).toContain(`>${texto}</option>`);
    }
    expect(html.match(/<option /g)).toHaveLength(6);
  });

  it('mostra os filtros da URL nos campos', () => {
    const filtrado = renderToStaticMarkup(
      <FiltrosPessoas filtros={{ q: 'zeta', papel: 'comum', pagina: 2 }} />,
    );
    expect(filtrado).toContain('value="zeta"');
    expect(filtrado).toMatch(/<option value="comum"[^>]*selected/);
  });

  it('empilha a 100% no celular e fica numa linha a partir de 768px', () => {
    expect(html).toContain('flex-col');
    expect(html).toContain('md:flex-row');
  });
});

describe('ContagemPessoas (E9): aria-live polite com a frase do painel', () => {
  it('anuncia com aria-live="polite"', () => {
    const html = renderToStaticMarkup(<ContagemPessoas totalFiltrado={1} total={1} />);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('>1 pessoa<');
  });

  it('diz "{n} pessoas" sem filtro e "{n} de {total} pessoas" com filtro', () => {
    expect(renderToStaticMarkup(<ContagemPessoas totalFiltrado={52} total={52} />)).toContain(
      '>52 pessoas<',
    );
    expect(renderToStaticMarkup(<ContagemPessoas totalFiltrado={51} total={52} />)).toContain(
      '>51 de 52 pessoas<',
    );
    expect(renderToStaticMarkup(<ContagemPessoas totalFiltrado={0} total={52} />)).toContain(
      '>0 de 52 pessoas<',
    );
  });
});

describe('SemResultado (E9): busca sem resultado', () => {
  it('"Ninguém encontrado" em h3 e o link "limpe a busca" para a rota sem filtros', () => {
    const html = renderToStaticMarkup(
      <SemResultado filtros={{ q: 'zzz', papel: 'todos', pagina: 1 }} />,
    );
    expect(html).toMatch(/<h3[^>]*>Ninguém encontrado<\/h3>/);
    expect(html).toContain('Ninguém com esse nome ou @ entrou no blog ainda. Confira a grafia ou ');
    expect(html).toMatch(/<a[^>]*href="\/admin\/papeis"[^>]*>limpe a busca<\/a>/);
  });

  it('só com o filtro de papel, não fala de nome nem de grafia', () => {
    const html = renderToStaticMarkup(
      <SemResultado filtros={{ q: '', papel: 'bloqueada', pagina: 1 }} />,
    );
    expect(html).toContain('Ninguém encontrado');
    expect(html).not.toContain('esse nome');
    expect(html).toMatch(/<a[^>]*href="\/admin\/papeis"[^>]*>limpe o filtro<\/a>/);
  });
});

describe('PaginacaoPessoas (E9): 50 por página, mantendo q e papel', () => {
  const filtros = { q: 'zeta', papel: 'comum', pagina: 1 } as const;

  it('some quando cabe em uma página', () => {
    expect(renderToStaticMarkup(<PaginacaoPessoas filtros={filtros} paginas={1} />)).toBe('');
  });

  it('na página 1 tem "Página 1 de 2" e "Próxima" que mantém os filtros; sem "Anterior"', () => {
    const html = renderToStaticMarkup(<PaginacaoPessoas filtros={filtros} paginas={2} />);
    expect(html).toContain('Página 1 de 2');
    expect(html).toMatch(
      /<a[^>]*href="\/admin\/papeis\?q=zeta&amp;papel=comum&amp;pagina=2"[^>]*>Próxima<\/a>/,
    );
    expect(html).not.toContain('Anterior');
    expect(html).toMatch(/<nav[^>]*aria-label="Paginação"/);
  });

  it('na página 2 tem "Anterior" (volta à 1 sem pagina na URL) e não tem "Próxima"', () => {
    const html = renderToStaticMarkup(
      <PaginacaoPessoas filtros={{ ...filtros, pagina: 2 }} paginas={2} />,
    );
    expect(html).toContain('Página 2 de 2');
    expect(html).toMatch(
      /<a[^>]*href="\/admin\/papeis\?q=zeta&amp;papel=comum"[^>]*>Anterior<\/a>/,
    );
    expect(html).not.toContain('Próxima');
  });

  it('os links têm 44px de altura (botão secundário sm)', () => {
    const html = renderToStaticMarkup(<PaginacaoPessoas filtros={filtros} paginas={2} />);
    expect(html).toContain('h-11');
    expect(html).toContain('border-foreground');
  });
});

describe('TabelaPessoas (≥ 1024px)', () => {
  const html = renderToStaticMarkup(
    <TabelaPessoas pessoas={[ADMIN, PESSOA, FALHOU]} euHandle="ana" unicoAdmin />,
  );

  it('só aparece a partir de 1024px', () => {
    expect(html).toMatch(/<table[^>]*class="[^"]*hidden[^"]*lg:table/);
  });

  it('tem a legenda sr-only e as 6 colunas com scope="col"', () => {
    expect(html).toContain('<caption class="sr-only">Pessoas que já entraram no blog</caption>');
    for (const coluna of [
      'Pessoa',
      'Papel',
      'Cargo do clã',
      'Publicação',
      'Última conferência',
      'Ações',
    ]) {
      expect(html).toMatch(new RegExp(`<th[^>]*scope="col"[^>]*>${coluna}</th>`));
    }
  });

  it('a pessoa é th scope="row", com "(você)" só na própria linha e o @ que quebra em qualquer ponto', () => {
    expect(html.match(/<th[^>]*scope="row"/g)).toHaveLength(3);
    expect(html.match(/\(você\)/g)).toHaveLength(1);
    expect(html).toMatch(/Ana Admin \(você\)/);
    expect(html).toMatch(/\[overflow-wrap:anywhere\][^>]*>@zeca/);
  });

  it('mantém os data-testid do E2E e tem o botão Gerenciar por linha', () => {
    expect(html).toContain('data-testid="painel-pessoas"');
    expect(html.match(/data-testid="linha-pessoa"/g)).toHaveLength(3);
    expect(html).toContain('aria-label="Gerenciar Zeca da Silva"');
  });

  it('mostra "Nunca", "Ainda não conferido" e a segunda linha da última tentativa que falhou', () => {
    expect(html).toContain('Nunca');
    expect(html).toContain('Ainda não conferido');
    expect(html.match(/A última tentativa falhou/g)).toHaveLength(1);
  });

  it('não usa estilo inline', () => {
    expect(html).not.toContain('style=');
  });
});

describe('CartoesPessoas (< 1024px)', () => {
  const html = renderToStaticMarkup(
    <CartoesPessoas pessoas={[ADMIN, PESSOA, FALHOU]} euHandle="ana" unicoAdmin />,
  );

  it('é uma <ul> de cards que some a partir de 1024px', () => {
    expect(html).toMatch(/^<ul[^>]*class="[^"]*lg:hidden/);
    expect(html).toContain('data-testid="cartoes-pessoas"');
    expect(html.match(/<li[^>]*data-testid="cartao-pessoa"/g)).toHaveLength(3);
  });

  it('cada card tem um <dl> com os 4 campos e o Gerenciar a 100%', () => {
    expect(html.match(/<dl/g)).toHaveLength(3);
    expect(html.match(/<dt[^>]*>Papel<\/dt>/g)).toHaveLength(3);
    expect(html.match(/<dt[^>]*>Cargo do clã<\/dt>/g)).toHaveLength(3);
    expect(html.match(/<dt[^>]*>Publicação<\/dt>/g)).toHaveLength(3);
    expect(html.match(/<dt[^>]*>Última conferência<\/dt>/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*class="[^"]*w-full/g)).toHaveLength(3);
  });

  it('usa borda de 1px, raio de 6px e 16px de padding (UI-SPEC)', () => {
    expect(html).toContain('border-border');
    expect(html).toContain('rounded-md');
    expect(html).toContain('p-4');
  });

  it('"(você)" só no card da própria pessoa e o nome quebra em qualquer ponto', () => {
    expect(html.match(/\(você\)/g)).toHaveLength(1);
    expect(html).toContain('[overflow-wrap:anywhere]');
  });

  it('mostra a última tentativa que falhou e não usa estilo inline', () => {
    expect(html.match(/A última tentativa falhou/g)).toHaveLength(1);
    expect(html).not.toContain('style=');
  });
});
