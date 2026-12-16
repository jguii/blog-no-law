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
