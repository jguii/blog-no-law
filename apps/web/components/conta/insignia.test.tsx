import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Insignia, ListaInsignias, SeloPapel } from './insignia';

describe('Insignia', () => {
  it('mostra o nome e um ponto SVG de 12px aria-hidden com dois círculos, um por tema', () => {
    const html = renderToStaticMarkup(<Insignia nome="Veterano" cor={0xf1c40f} />);
    expect(html).toContain('Veterano');
    expect(html).toMatch(/<svg[^>]*width="12"[^>]*height="12"[^>]*aria-hidden="true"/);
    expect(html.match(/<circle/g)).toHaveLength(2);
    // Escuro mantém; claro escurece (UI-SPEC).
    expect(html).toMatch(/<circle[^>]*fill="#f1c40f"[^>]*class="[^"]*light:hidden/);
    expect(html).toMatch(/<circle[^>]*fill="#856c08"[^>]*class="[^"]*hidden light:inline/);
  });

  it('tem as classes da pílula neutra com raio de 6px', () => {
    const html = renderToStaticMarkup(<Insignia nome="X" cor={0x5865f2} />);
    expect(html).toContain('<li');
    for (const classe of [
      'rounded-md',
      'border-border',
      'bg-muted',
      'text-foreground',
      'max-w-full',
    ]) {
      expect(html).toContain(classe);
    }
  });

  it('nunca usa o atributo style', () => {
    expect(renderToStaticMarkup(<Insignia nome="X" cor={0xabcdef} />)).not.toContain('style=');
  });

  it('cor 0 vira ponto neutro em --muted-foreground', () => {
    const html = renderToStaticMarkup(<Insignia nome="Sem cor" cor={0} />);
    expect(html).toContain('Sem cor');
    expect(html).not.toContain('fill="#');
    expect(html).toContain('fill-muted-foreground');
  });
});

describe('ListaInsignias', () => {
  it('sem insígnias não renderiza nada (nem h2 vazio)', () => {
    expect(renderToStaticMarkup(<ListaInsignias insignias={[]} />)).toBe('');
  });

  it('com itens mostra o h2 e a lista rotulada', () => {
    const html = renderToStaticMarkup(
      <ListaInsignias insignias={[{ id: '1', nome: 'Veterano', cor: 0xff0000, posicao: 3 }]} />,
    );
    expect(html).toMatch(/<h2[^>]*>Cargos no Discord<\/h2>/);
    expect(html).toContain('<ul');
    expect(html).toContain('aria-label="Cargos no Discord"');
    expect(html).toContain('data-testid="perfil-insignias"');
    expect(html).toContain('Veterano');
  });
});

describe('SeloPapel', () => {
  it('Admin e Moderador com o fundo vermelho e raio de 4px', () => {
    const admin = renderToStaticMarkup(<SeloPapel papel="admin" />);
    const mod = renderToStaticMarkup(<SeloPapel papel="moderator" />);
    expect(admin).toContain('Admin');
    expect(mod).toContain('Moderador');
    for (const classe of ['bg-primary', 'text-primary-foreground', 'rounded-sm']) {
      expect(admin).toContain(classe);
    }
  });
});
