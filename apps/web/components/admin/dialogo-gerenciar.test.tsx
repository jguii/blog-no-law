import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Pessoa } from '@blog/shared/papeis';
import { aoCancelar, DialogoView, type Etapa } from './dialogo-gerenciar';

vi.mock('@/app/admin/papeis/actions', () => ({
  mudarPapel: vi.fn(),
  mudarPublicacao: vi.fn(),
}));

const PESSOA: Pessoa = {
  id: '7d1a1f0e-8f0e-4f7f-9d55-1e0a64bd2f10',
  handle: 'zeca',
  nome: 'Zeca da Silva',
  avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
  papel: 'none',
  membro: true,
  conferido: true,
  publicacao: 'liberada',
  ultimaConferencia: '2026-12-04T18:42:00.000Z',
  ultimaFalhou: false,
};

type Opcoes = {
  pessoa?: Partial<Pessoa>;
  souEu?: boolean;
  unicoAdmin?: boolean;
  etapa?: Etapa;
  escolha?: Pessoa['papel'];
  pendente?: boolean;
  erro?: string | null;
};

function html(opcoes: Opcoes = {}): string {
  const pessoa = { ...PESSOA, ...opcoes.pessoa };
  return renderToStaticMarkup(
    <DialogoView
      pessoa={pessoa}
      souEu={opcoes.souEu ?? false}
      unicoAdmin={opcoes.unicoAdmin ?? false}
      etapa={opcoes.etapa ?? { tipo: 'gerenciar' }}
      escolha={opcoes.escolha ?? pessoa.papel}
      pendente={opcoes.pendente ?? false}
      erro={opcoes.erro ?? null}
      dialogoRef={() => undefined}
      acionar={() => undefined}
      onEscolher={() => undefined}
      onConfirmar={() => undefined}
      onVoltar={() => undefined}
      onFechar={() => undefined}
      onClose={() => undefined}
    />,
  );
}

// O trecho do `<input>` radio de um valor, para olhar `disabled`/`checked` sem depender da ordem dos atributos.
function radio(markup: string, valor: string): string {
  const trecho = markup.split('<input').find((t) => t.includes(`value="${valor}"`));
  if (!trecho) throw new Error(`radio ${valor} não encontrado`);
  return trecho.slice(0, trecho.indexOf('>'));
}

// O `<button>` que contém o texto, até o `</button>`.
function botao(markup: string, texto: string): string {
  const i = markup.split('<button').find((t) => t.includes(`>${texto}</button>`));
  if (!i) throw new Error(`botão "${texto}" não encontrado`);
  return i;
}

describe('DialogoView: papel (D-07)', () => {
  it('só oferece "Sem papel extra", "Moderador" e "Admin", nunca "Membro"', () => {
    const out = html();
    expect(out).toContain('Papel no blog');
    expect(out).toContain('Sem papel extra');
    expect(out).toContain('>Moderador<');
    expect(out).toContain('>Admin<');
    expect(out.match(/type="radio"/g)).toHaveLength(3);
    expect(out).not.toContain('value="member"');
    expect(out).not.toContain('value="membro"');
    expect(out).not.toMatch(/>Membro</);
  });

  it('"Mudar papel" fica desabilitado até a escolha mudar', () => {
    expect(botao(html(), 'Mudar papel')).toContain('disabled=""');
    expect(botao(html({ escolha: 'moderator' }), 'Mudar papel')).not.toContain('disabled=""');
  });

  it('mostra o estado do cargo do clã na identidade', () => {
    expect(html()).toContain('Tem o cargo do clã · conferido em 4 dez. 2026');
  });
});

describe('DialogoView: publicação (D-08)', () => {
  it('quem tem o cargo e está liberado: "Bloquear publicação" habilitado', () => {
    const out = html();
    expect(out).toContain('Liberada pelo cargo do clã');
    const b = botao(out, 'Bloquear publicação');
    expect(b).not.toContain('disabled=""');
    expect(b).toContain('border-destructive');
  });

  it('quem está bloqueado: "Desbloquear publicação" no estilo secundário', () => {
    const out = html({ pessoa: { publicacao: 'bloqueada' } });
    expect(out).toContain('Bloqueada pelo admin');
    const b = botao(out, 'Desbloquear publicação');
    expect(b).not.toContain('disabled=""');
    expect(b).toContain('border-foreground');
    expect(out).not.toContain('>Bloquear publicação<');
  });

  it.each([
    ['moderator', 'moderador'],
    ['admin', 'admin'],
  ] as const)('%s: botão desabilitado com a nota de D-08', (papel, nome) => {
    const out = html({ pessoa: { papel } });
    expect(botao(out, 'Bloquear publicação')).toContain('disabled=""');
    expect(out).toContain(`Para bloquear a publicação, primeiro tire o papel de ${nome}.`);
  });

  it('comum sem o cargo e sem bloqueio: só o texto, sem botão', () => {
    const out = html({ pessoa: { membro: false, publicacao: 'sem_permissao' } });
    expect(out).toContain('Sem permissão: não tem o cargo do clã');
    expect(out).not.toContain('Bloquear publicação');
    expect(out).not.toContain('Desbloquear publicação');
  });
});

describe('DialogoView: último admin (D-10)', () => {
  const unico = { pessoa: { papel: 'admin' as const }, unicoAdmin: true };

  it('desabilita "Sem papel extra" e "Moderador", e deixa "Admin" marcado', () => {
    const out = html({ ...unico, souEu: true });
    expect(radio(out, 'none')).toContain('disabled=""');
    expect(radio(out, 'moderator')).toContain('disabled=""');
    expect(radio(out, 'admin')).not.toContain('disabled=""');
    expect(radio(out, 'admin')).toContain('checked=""');
  });

  it('a nota role="note" diz "Você é o único admin" para a própria pessoa', () => {
    const out = html({ ...unico, souEu: true });
    expect(out).toMatch(/role="note"[^>]*>[^<]*Você é o único admin\./);
    expect(out).toContain('Torne outra pessoa admin antes de deixar o papel.');
  });

  it('a nota cita a pessoa quando não é você', () => {
    const out = html({ ...unico, souEu: false });
    expect(out).toContain(
      'Zeca da Silva é o único admin. Torne outra pessoa admin antes de tirar este papel.',
    );
  });

  it('sem ser o único admin não há nota nem radio desabilitado', () => {
    const out = html({ pessoa: { papel: 'admin' }, unicoAdmin: false });
    expect(out).not.toContain('role="note"');
    expect(radio(out, 'none')).not.toContain('disabled=""');
  });
});

describe('DialogoView: confirmação', () => {
  const etapa: Etapa = { tipo: 'confirmar', acao: { tipo: 'papel', para: 'moderator' } };

  it('mostra o título e o botão da UI-SPEC, com "Voltar" ao lado', () => {
    const out = html({ etapa, escolha: 'moderator' });
    expect(out).toContain('Tornar Zeca da Silva moderador?');
    expect(out).toContain('Sim, tornar moderador');
    expect(botao(out, 'Voltar')).toContain('autofocus');
    expect(out).toContain('data-testid="confirmar-mudanca"');
    expect(out).toContain('name="pessoaId"');
    expect(out).toContain('name="papel"');
  });

  it('bloquear usa o estilo destructive e envia bloqueada=true', () => {
    const out = html({
      etapa: { tipo: 'confirmar', acao: { tipo: 'publicacao', bloquear: true } },
    });
    expect(out).toContain('Bloquear a publicação de Zeca da Silva?');
    expect(botao(out, 'Sim, bloquear')).toContain('border-destructive');
    expect(out).toMatch(/name="bloqueada"[^>]*value="true"|value="true"[^>]*name="bloqueada"/);
  });

  it('pendente: "Salvando…", botões desabilitados e aria-busy no diálogo', () => {
    const out = html({ etapa, escolha: 'moderator', pendente: true });
    expect(out).toContain('aria-busy="true"');
    expect(botao(out, 'Salvando…')).toContain('disabled=""');
    expect(botao(out, 'Voltar')).toContain('disabled=""');
    expect(out).not.toContain('Sim, tornar moderador');
  });

  it('sem pendência o diálogo não fica ocupado', () => {
    expect(html({ etapa, escolha: 'moderator' })).not.toContain('aria-busy="true"');
  });

  it('o erro aparece como role="alert", acima dos botões', () => {
    const out = html({ etapa, escolha: 'moderator', erro: 'Não deu para salvar a mudança.' });
    expect(out).toMatch(/role="alert"[^>]*>Não deu para salvar a mudança\./);
    expect(out.indexOf('role="alert"')).toBeLessThan(
      out.indexOf('data-testid="confirmar-mudanca"'),
    );
  });
});

describe('aoCancelar (Esc)', () => {
  it('ignora o Esc enquanto salva', () => {
    const preventDefault = vi.fn();
    aoCancelar({ preventDefault }, true);
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it('deixa o Esc fechar quando não há nada salvando', () => {
    const preventDefault = vi.fn();
    aoCancelar({ preventDefault }, false);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
