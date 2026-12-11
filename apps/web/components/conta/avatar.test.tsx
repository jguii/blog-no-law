import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Avatar, iniciaisDe, mostraIniciais } from './avatar';

describe('iniciaisDe (D-21)', () => {
  it('duas palavras: a primeira letra de cada uma', () => {
    expect(iniciaisDe('Zeca Silva', 'zeca')).toBe('ZS');
  });

  it('uma palavra: as duas primeiras letras', () => {
    expect(iniciaisDe('Zeca', 'zeca')).toBe('ZE');
  });

  it('sem letras no nome cai para o @', () => {
    expect(iniciaisDe('🐉 ★', 'dragao_1')).toBe('DR');
    expect(iniciaisDe('🐉 ★', '@dragao_1')).toBe('DR');
  });

  it('usa só as duas primeiras palavras e ignora símbolos soltos', () => {
    expect(iniciaisDe('maria  da Silva', null)).toBe('MD');
    expect(iniciaisDe('★ Maria Souza', null)).toBe('MS');
  });

  it('letras acentuadas e resultado sempre em maiúsculas', () => {
    expect(iniciaisDe('ágata', null)).toBe('ÁG');
  });

  it('sem nada utilizável devolve vazio', () => {
    expect(iniciaisDe('★', undefined)).toBe('');
  });
});

describe('mostraIniciais', () => {
  it('sem src ou depois da falha da imagem', () => {
    expect(mostraIniciais(null, false)).toBe(true);
    expect(mostraIniciais('https://cdn.discordapp.com/a.png', true)).toBe(true);
    expect(mostraIniciais('https://cdn.discordapp.com/a.png', false)).toBe(false);
  });
});

describe('Avatar', () => {
  it('sem src renderiza as iniciais no círculo de tamanho fixo, sem <img> nem style', () => {
    const out = renderToStaticMarkup(<Avatar src={null} nome="Zeca Silva" tamanho={32} />);
    expect(out).toContain('ZS');
    expect(out).toContain('size-8');
    expect(out).toContain('bg-secondary');
    expect(out).toContain('text-secondary-foreground');
    expect(out).not.toContain('<img');
    expect(out).not.toContain('style=');
  });

  it('com src renderiza o <img> decorativo e ainda não mostra as iniciais', () => {
    const out = renderToStaticMarkup(
      <Avatar src="https://cdn.discordapp.com/avatars/1/a.png" nome="Zeca Silva" tamanho={32} />,
    );
    expect(out).toContain('<img');
    expect(out).toContain('alt=""');
    expect(out).toContain('referrerPolicy="no-referrer"');
    expect(out).not.toContain('ZS');
  });

  it('o nome sem letras usa o handle', () => {
    const out = renderToStaticMarkup(
      <Avatar src={null} nome="🐉 ★" handle="dragao_1" tamanho={80} />,
    );
    expect(out).toContain('DR');
    expect(out).toContain('size-20');
  });
});
