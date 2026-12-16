import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CampoBusca, CampoSelect, Opcao } from './campos';

describe('CampoBusca', () => {
  const html = renderToStaticMarkup(
    <CampoBusca id="q" name="q" rotulo="Buscar por nome ou @" defaultValue="zeca" />,
  );

  it('tem rótulo visível ligado ao campo, sem depender de placeholder', () => {
    expect(html).toMatch(/<label[^>]*for="q"[^>]*>Buscar por nome ou @<\/label>/);
    expect(html).not.toContain('sr-only');
    expect(html).not.toContain('placeholder');
  });

  it('é type="search" nativo com 44px, borda de 2px do token e o valor da URL', () => {
    expect(html).toContain('type="search"');
    expect(html).toContain('id="q"');
    expect(html).toContain('name="q"');
    expect(html).toContain('value="zeca"');
    expect(html).toContain('h-11');
    expect(html).toContain('border-2');
    expect(html).toContain('border-input');
  });

  it('limita o que se digita ao que a API aceita (64)', () => {
    expect(html).toContain('maxlength="64"');
  });

  it('não usa estilo inline nem cor literal', () => {
    expect(html).not.toContain('style=');
    expect(html).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('CampoSelect', () => {
  const opcoes = [
    { valor: 'todos', rotulo: 'Todos os papéis' },
    { valor: 'admin', rotulo: 'Admin' },
    { valor: 'comum', rotulo: 'Usuário comum' },
  ];
  const html = renderToStaticMarkup(
    <CampoSelect id="papel" name="papel" rotulo="Papel" opcoes={opcoes} defaultValue="comum" />,
  );

  it('é um select nativo com rótulo visível', () => {
    expect(html).toMatch(/<label[^>]*for="papel"[^>]*>Papel<\/label>/);
    expect(html).toContain('<select');
    expect(html).toContain('name="papel"');
    expect(html).toContain('h-11');
    expect(html).toContain('border-2');
  });

  it('lista as opções com o texto e o valor e marca a da URL', () => {
    expect(html).toContain('<option value="todos"');
    expect(html).toContain('>Todos os papéis</option>');
    expect(html).toMatch(/<option value="comum"[^>]*selected/);
    expect(html).not.toMatch(/<option value="admin"[^>]*selected/);
  });

  it('não usa estilo inline', () => {
    expect(html).not.toContain('style=');
  });
});

describe('Opcao', () => {
  it('radio nativo com o rótulo inteiro clicável, 44px e a cor de destaque do tema', () => {
    const html = renderToStaticMarkup(
      <Opcao
        tipo="radio"
        name="papel"
        value="admin"
        rotulo="Admin"
        descricao="Tudo do moderador."
      />,
    );
    expect(html).toMatch(/^<label/);
    expect(html).toContain('type="radio"');
    expect(html).toContain('name="papel"');
    expect(html).toContain('value="admin"');
    expect(html).toContain('min-h-11');
    expect(html).toContain('accent-primary');
    expect(html).toContain('size-5');
    expect(html).toContain('Admin');
    expect(html).toContain('Tudo do moderador.');
  });

  it('checkbox nativo, marcado e desabilitado quando pedido', () => {
    const html = renderToStaticMarkup(
      <Opcao
        tipo="checkbox"
        name="cargo"
        value="1"
        rotulo="Mostrar Veterano"
        defaultChecked
        disabled
      />,
    );
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('checked=""');
    expect(html).toContain('disabled=""');
  });

  it('sem descrição, não cria o segundo texto', () => {
    const html = renderToStaticMarkup(<Opcao tipo="radio" name="x" value="y" rotulo="Só rótulo" />);
    expect(html).not.toContain('text-muted-foreground');
  });
});
