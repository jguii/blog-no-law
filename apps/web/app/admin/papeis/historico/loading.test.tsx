import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Loading from './loading';

describe('loading.tsx da aba Histórico (E12, E13)', () => {
  const html = renderToStaticMarkup(<Loading />);

  it('diz "Carregando…" num role="status"', () => {
    expect(html).toMatch(/<[a-z]+[^>]*role="status"[^>]*>Carregando…<\//);
  });

  it('não repete o card do layout nem usa estilo inline', () => {
    expect(html).not.toContain('bg-card');
    expect(html).not.toContain('style=');
  });
});
