import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PrivacidadePage, { metadata } from './page';

describe('página Política de Privacidade', () => {
  const html = renderToStaticMarkup(<PrivacidadePage />);

  it('tem exatamente um h1 "Política de Privacidade"', () => {
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Política de Privacidade<\/h1>/);
  });

  it('tem cinco h2, nos títulos aprovados', () => {
    expect(html.match(/<h2/g)?.length).toBe(5);
    for (const titulo of [
      'O que o site guarda',
      'Para que serve o login',
      'O que fica público',
      'O que o site não faz',
      'Seus dados, sua escolha',
    ]) {
      expect(html).toMatch(new RegExp(`<h2[^>]*>${titulo}</h2>`));
    }
  });

  it('tem duas listas (ul) com oito itens no total', () => {
    expect(html.match(/<ul/g)?.length).toBe(2);
    expect(html.match(/<li[ >]/g)?.length).toBe(8);
  });

  it('termina com o fecho que manda falar com um admin do clã', () => {
    expect(html).toContain('Fale com um admin do clã.');
  });

  it('não cita a lei nem a palavra proibida (D-14)', () => {
    expect(/lgpd/i.test(html)).toBe(false);
    expect(/cookie/i.test(html)).toBe(false);
  });

  it('define o título da aba', () => {
    expect(metadata.title).toBe('Política de Privacidade');
  });
});
