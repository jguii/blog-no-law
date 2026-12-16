import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { aoClicarEntrar, BotaoEntrar, hrefDeEntrar } from './botao-entrar';

vi.mock('next/navigation', () => ({ usePathname: () => '/sobre' }));

describe('BotaoEntrar: variante pagina', () => {
  const html = renderToStaticMarkup(<BotaoEntrar variante="pagina" />);

  it('é um link para /entrar/iniciar com o caminho atual como destino', () => {
    expect(html).toContain('href="/entrar/iniciar?next=%2Fsobre"');
    expect(html).toContain('data-testid="botao-entrar"');
  });

  it('usa o botão primário de 52px, o logo branco e o texto "Entrar com Discord"', () => {
    expect(html).toContain('bg-brand-button');
    expect(html).toContain('h-13');
    expect(html).toContain('text-white');
    expect(html).toContain('Entrar com Discord');
    expect(html).not.toContain('aria-disabled');
  });
});

describe('BotaoEntrar: variante faixa', () => {
  const html = renderToStaticMarkup(<BotaoEntrar variante="faixa" />);

  it('é o botão secundário pequeno', () => {
    expect(html).toContain('border-foreground');
    expect(html).toContain('h-11');
  });

  it('mostra o rótulo completo a partir de 1024px e "Entrar" + sr-only de 768 a 1023px', () => {
    expect(html).toMatch(/hidden lg:inline">Entrar com Discord</);
    expect(html).toMatch(/lg:hidden">Entrar<span class="sr-only"> com Discord<\/span>/);
  });
});

describe('BotaoEntrar: variante painel', () => {
  it('ocupa a largura toda com 52px', () => {
    const html = renderToStaticMarkup(<BotaoEntrar variante="painel" />);
    expect(html).toContain('w-full');
    expect(html).toContain('h-13');
    expect(html).toContain('Entrar com Discord');
  });
});

describe('BotaoEntrar: destino', () => {
  it('o next explícito vence o caminho atual', () => {
    const html = renderToStaticMarkup(<BotaoEntrar variante="pagina" next="/regras" />);
    expect(html).toContain('href="/entrar/iniciar?next=%2Fregras"');
  });

  it('hrefDeEntrar passa o destino por caminhoSeguro', () => {
    expect(hrefDeEntrar('//outro.site')).toBe('/entrar/iniciar?next=%2F');
    expect(hrefDeEntrar('/sobre?a=1')).toBe('/entrar/iniciar?next=%2Fsobre%3Fa%3D1');
  });
});

describe('aoClicarEntrar', () => {
  it('o primeiro clique navega e marca pendente; o segundo não navega de novo', () => {
    expect(aoClicarEntrar(false)).toEqual({ navegar: true, pendente: true });
    expect(aoClicarEntrar(true)).toEqual({ navegar: false, pendente: true });
  });
});
