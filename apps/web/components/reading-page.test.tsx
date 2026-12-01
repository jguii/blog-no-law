import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReadingPage } from './reading-page';

// Separa um atributo `class` em lista (lista vazia para `undefined`).
function classes(valor: string | undefined): string[] {
  return (valor ?? '').split(/\s+/).filter((c) => c !== '');
}

const RESPIRO = ['md:px-8', 'md:py-16', 'px-4', 'py-8'];
const PADDING = /^(?:[a-z0-9]+:)*p[xytblrse]?-/;

describe('ReadingPage (card de leitura do clã)', () => {
  const html = renderToStaticMarkup(
    <ReadingPage id="t" title="Título">
      <p>x</p>
    </ReadingPage>,
  );

  it('é um article rotulado pelo h1', () => {
    expect(html).toContain('<article aria-labelledby="t"');
    expect(html).toMatch(/<h1[^>]*id="t"[^>]*>Título<\/h1>/);
  });

  it('tem um único h1 no Display', () => {
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toMatch(/<h1[^>]*class="[^"]*text-display/);
  });

  it('tem a faixa de gradiente da marca de 6px no topo do card', () => {
    expect(html).toMatch(/class="[^"]*bg-brand[^"]*"/);
    expect(html).toMatch(/class="[^"]*h-1\.5/);
  });

  it('usa só o traço de pincel do título como ornamento (D-19)', () => {
    expect(html).toContain('<svg aria-hidden="true"');
    expect(html).toContain('viewBox="0 0 300 10"');
    expect(html).not.toContain('viewBox="0 0 120 60"');
    expect(html.match(/<svg/g)?.length).toBe(1);
  });

  it('limita o card a 760px e o corpo a 664px, com quebra de palavras longas', () => {
    expect(html).toMatch(/class="[^"]*max-w-190/);
    expect(html).toMatch(/class="[^"]*max-w-166/);
    expect(html).toMatch(/class="[^"]*wrap-anywhere/);
  });

  it('renderiza os filhos dentro do corpo', () => {
    expect(html).toContain('<p>x</p>');
  });
  it('dá respiro ao card: 16px nas laterais e 32px em cima e embaixo no celular, 32px e 64px a partir de 768px', () => {
    const grupo = /^<div class="([^"]*)"><article /.exec(html)?.[1];
    const presentes = RESPIRO.filter((c) => classes(grupo).includes(c));
    expect(presentes.join(' ')).toBe('md:px-8 md:py-16 px-4 py-8');
  });

  it('deixa o respiro fora do article: o card continua com até 760px', () => {
    const abertura = /<article [^>]*>/.exec(html)?.[0] ?? '';
    const doArticle = classes(/\sclass="([^"]*)"/.exec(abertura)?.[1]);
    expect(doArticle).toEqual(expect.arrayContaining(['mx-auto', 'max-w-190']));
    expect(doArticle.filter((c) => PADDING.test(c)).join(' ')).toBe('');
  });
});
