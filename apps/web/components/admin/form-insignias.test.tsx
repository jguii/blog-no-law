import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CargoDiscord } from '@blog/shared/insignias';
import { FormInsigniasView, marcasDoCargo } from './form-insignias';

vi.mock('@/app/admin/papeis/actions', () => ({ salvarInsignias: vi.fn() }));

const VETERANOS: CargoDiscord = {
  id: '600000000000000011',
  nome: 'Veteranos',
  cor: 0xf1c40f, // amarelo: sem contraste no tema claro
  posicao: 8,
  visivel: false,
  daMembro: false,
};
const MEMBROS: CargoDiscord = {
  id: '200000000000000001',
  nome: 'Membros',
  cor: 0x5865f2, // blurple: 3:1 nos dois temas
  posicao: 3,
  visivel: true,
  daMembro: true,
};

function render(
  cargos: CargoDiscord[],
  extra: Partial<Parameters<typeof FormInsigniasView>[0]> = {},
) {
  return renderToStaticMarkup(
    <FormInsigniasView cargos={cargos} pendente={false} mensagem={null} falha={false} {...extra} />,
  );
}

describe('marcasDoCargo (D-15, D-16)', () => {
  it('cargo amarelo mostra "Cor ajustada para leitura" (ajustada no claro)', () => {
    expect(marcasDoCargo(VETERANOS)).toEqual(['Cor ajustada para leitura']);
  });

  it('cargo 0x5865f2 não é ajustado nos dois temas e não ganha a marca', () => {
    expect(marcasDoCargo({ cor: 0x5865f2, daMembro: false })).toEqual([]);
  });

  it('cargo que dá o papel de membro mostra "Dá o papel de membro"', () => {
    expect(marcasDoCargo(MEMBROS)).toEqual(['Dá o papel de membro']);
  });

  it('cargo sem cor (0) vira ponto neutro e não tem ajuste', () => {
    expect(marcasDoCargo({ cor: 0, daMembro: false })).toEqual([]);
  });

  it('as duas marcas juntas', () => {
    expect(marcasDoCargo({ cor: 0xf1c40f, daMembro: true })).toEqual([
      'Dá o papel de membro',
      'Cor ajustada para leitura',
    ]);
  });
});

describe('FormInsigniasView', () => {
  it('lista os cargos na ordem recebida, cada um com a caixa "Mostrar {cargo} como insígnia"', () => {
    const html = render([VETERANOS, MEMBROS]);
    expect(html).toContain('data-testid="lista-insignias"');
    expect(html.indexOf('Veteranos')).toBeLessThan(html.indexOf('Membros'));
    expect(html).toContain('aria-label="Mostrar Veteranos como insígnia"');
    expect(html).toContain('aria-label="Mostrar Membros como insígnia"');
    expect(html.match(/name="visivel"/g)).toHaveLength(2);
    expect(html).toContain(`value="${VETERANOS.id}"`);
  });

  it('só vem marcado o cargo que já era insígnia (cargos novos chegam desmarcados)', () => {
    const html = render([VETERANOS, MEMBROS]);
    const caixas = html.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    expect(caixas).toHaveLength(2);
    expect(caixas[0]).not.toContain('checked');
    expect(caixas[1]).toContain('checked');
  });

  it('mostra as marcas ao lado do cargo', () => {
    const html = render([VETERANOS, MEMBROS]);
    expect(html).toContain('Cor ajustada para leitura');
    expect(html).toContain('Dá o papel de membro');
  });

  it('a prévia é a insígnia do perfil, sem style inline (CSP)', () => {
    const html = render([VETERANOS]);
    expect(html).toContain('fill="#f1c40f"');
    expect(html).not.toContain('style=');
  });

  it('o botão primário diz "Salvar insígnias" e, pendente, "Salvando…" e fica desabilitado', () => {
    expect(render([VETERANOS])).toContain('Salvar insígnias');
    const pendente = render([VETERANOS], { pendente: true });
    expect(pendente).toContain('Salvando…');
    expect(pendente).toMatch(/<button[^>]*disabled[^>]*>/);
  });

  it('o resultado de sucesso vai num role="status"', () => {
    const html = render([VETERANOS], {
      mensagem: 'Insígnias salvas. Os perfis já mostram a escolha nova.',
    });
    expect(html).toMatch(
      /role="status"[^>]*>Insígnias salvas\. Os perfis já mostram a escolha nova\./,
    );
  });

  it('a falha mostra a falha genérica com role="alert"', () => {
    const html = render([VETERANOS], { falha: true });
    expect(html).toMatch(/role="alert"[^>]*>Não deu para salvar a mudança\./);
    expect(html).toContain('a API pode estar acordando (leva até um minuto)');
  });

  it('sem falha não há alerta', () => {
    expect(render([VETERANOS])).not.toContain('role="alert"');
  });
});

// Backstop E12 e estado vazio D-15 (plano 03-25).
function cargosDeNomeLongo(n: number): CargoDiscord[] {
  return Array.from({ length: n }, (_, i) => ({
    id: String(600000000000000100 + i),
    nome: `Cargo ${i + 1} ${'x'.repeat(90)}`,
    cor: 0x5865f2,
    posicao: 50 - i,
    visivel: false,
    daMembro: false,
  }));
}

function botoesDeSalvar(html: string): string[] {
  return html.match(/<button[^>]*type="submit"[^>]*>Salvar insígnias<\/button>/g) ?? [];
}

describe('FormInsigniasView com muitos cargos (E12)', () => {
  it('com 13 cargos o botão "Salvar insígnias" aparece no topo e no fim', () => {
    const html = render(cargosDeNomeLongo(13));
    expect(botoesDeSalvar(html)).toHaveLength(2);
    // O de cima vem antes da lista e o de baixo depois dela.
    const primeiro = html.indexOf('Salvar insígnias');
    const ultimo = html.lastIndexOf('Salvar insígnias');
    expect(primeiro).toBeLessThan(html.indexOf('data-testid="lista-insignias"'));
    expect(ultimo).toBeGreaterThan(html.indexOf('</ul>'));
  });

  it('os dois botões enviam o mesmo formulário', () => {
    const html = render(cargosDeNomeLongo(13));
    expect(html.match(/<form[ >]/g)).toHaveLength(1);
    const form = html.slice(html.indexOf('<form'), html.indexOf('</form>'));
    expect(botoesDeSalvar(form)).toHaveLength(2);
    expect(html).not.toMatch(/<button[^>]*\sform=/);
  });

  it('com 12 cargos ainda é um botão só', () => {
    expect(botoesDeSalvar(render(cargosDeNomeLongo(12)))).toHaveLength(1);
  });

  it('com 13 cargos, pendente, os dois botões dizem "Salvando…" e ficam desabilitados', () => {
    const html = render(cargosDeNomeLongo(13), { pendente: true });
    expect(html.match(/<button[^>]*disabled[^>]*>Salvando…<\/button>/g)).toHaveLength(2);
  });

  it('o resultado e o alerta aparecem uma vez só, mesmo com os dois botões', () => {
    const html = render(cargosDeNomeLongo(13), { mensagem: 'Insígnias salvas.', falha: true });
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
  });

  it('nome de cargo longo só entra como texto e quebra em qualquer ponto (sem style)', () => {
    const html = render(cargosDeNomeLongo(13));
    expect(html).toContain(`Cargo 1 ${'x'.repeat(90)}`);
    expect(html).toContain('[overflow-wrap:anywhere]');
    expect(html).not.toContain('style=');
  });
});

describe('FormInsigniasView sem nenhum cargo (D-15)', () => {
  const html = render([]);

  it('mostra o título "Nenhum cargo ainda" e o texto que aponta para Ressincronizar', () => {
    expect(html).toMatch(/<h3[^>]*>Nenhum cargo ainda<\/h3>/);
    expect(html).toContain(
      'O bot ainda não leu os cargos do servidor. Use Ressincronizar para buscar agora.',
    );
  });

  it('não tem formulário, lista nem botão de salvar', () => {
    expect(html).not.toContain('<form');
    expect(html).not.toContain('data-testid="lista-insignias"');
    expect(html).not.toContain('Salvar insígnias');
    expect(html).not.toContain('<button');
  });

  it('não usa estilo inline', () => {
    expect(html).not.toContain('style=');
  });
});
