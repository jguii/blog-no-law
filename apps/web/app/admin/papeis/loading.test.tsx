import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Loading from './loading';

describe('loading.tsx do painel de papéis (E9)', () => {
  const html = renderToStaticMarkup(<Loading />);

  it('diz "Carregando o painel…" num role="status"', () => {
    expect(html).toMatch(/<[a-z]+[^>]*role="status"[^>]*>Carregando o painel…<\//);
  });

  it('não repete o card do layout nem usa estilo inline', () => {
    expect(html).not.toContain('bg-card');
    expect(html).not.toContain('style=');
  });
});
