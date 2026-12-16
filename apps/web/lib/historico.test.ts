import { describe, expect, it } from 'vitest';
import type { EntradaHistorico } from '@blog/shared/papeis';
import { dataDoHistorico, fraseDoHistorico, hrefHistorico, lerPaginaHistorico } from './historico';

const ANA = { tipo: 'pessoa', nome: 'Ana Admin', handle: 'ana' } as const;
const ALVO = {
  nome: 'Marcos Membro',
  handle: 'marcos',
  avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
} as const;

function entrada(parcial: Partial<EntradaHistorico>): EntradaHistorico {
  return {
    id: '7d1a1f0e-8f0e-4f7f-9d55-1e0a64bd2f10',
    quando: '2026-12-04T18:42:00.000Z',
    autor: ANA,
    alvo: ALVO,
    tipo: 'role',
    de: 'none',
    para: 'moderator',
    ...parcial,
  };
}

describe('fraseDoHistorico: papel (D-11)', () => {
  it('none para moderator', () => {
    expect(fraseDoHistorico(entrada({}))).toBe('Ana Admin tornou Marcos Membro moderador.');
  });

  it('none para admin', () => {
    expect(fraseDoHistorico(entrada({ para: 'admin' }))).toBe(
      'Ana Admin tornou Marcos Membro admin.',
    );
  });

  it('moderator para admin', () => {
    expect(fraseDoHistorico(entrada({ de: 'moderator', para: 'admin' }))).toBe(
      'Ana Admin tornou Marcos Membro admin.',
    );
  });

  it('admin para moderator', () => {
    expect(fraseDoHistorico(entrada({ de: 'admin', para: 'moderator' }))).toBe(
      'Ana Admin trocou Marcos Membro de admin para moderador.',
    );
  });

  it('tirar o papel diz qual era, em minúsculas', () => {
    expect(fraseDoHistorico(entrada({ de: 'moderator', para: 'none' }))).toBe(
      'Ana Admin tirou o papel de moderador de Marcos Membro.',
    );
    expect(fraseDoHistorico(entrada({ de: 'admin', para: 'none' }))).toBe(
      'Ana Admin tirou o papel de admin de Marcos Membro.',
    );
  });

  it('autor igual ao alvo saindo de admin vira "deixou de ser admin"', () => {
    const eu = { nome: 'Ana Admin', handle: 'ana', avatarUrl: ALVO.avatarUrl };
    expect(fraseDoHistorico(entrada({ alvo: eu, de: 'admin', para: 'none' }))).toBe(
      'Ana Admin deixou de ser admin.',
    );
    expect(fraseDoHistorico(entrada({ alvo: eu, de: 'admin', para: 'moderator' }))).toBe(
      'Ana Admin deixou de ser admin.',
    );
  });

  it('o admin de bootstrap aparece como "Configuração inicial"', () => {
    expect(fraseDoHistorico(entrada({ autor: { tipo: 'bootstrap' }, para: 'admin' }))).toBe(
      'Configuração inicial tornou Marcos Membro admin.',
    );
  });
});

describe('fraseDoHistorico: bloqueio e membro', () => {
  it('bloqueou e desbloqueou a publicação', () => {
    expect(
      fraseDoHistorico(entrada({ tipo: 'publish_block', de: 'liberada', para: 'bloqueada' })),
    ).toBe('Ana Admin bloqueou a publicação de Marcos Membro.');
    expect(
      fraseDoHistorico(entrada({ tipo: 'publish_block', de: 'bloqueada', para: 'liberada' })),
    ).toBe('Ana Admin desbloqueou a publicação de Marcos Membro.');
  });

  it('passou a ser membro e deixou de ser membro, pela Conferência com o Discord', () => {
    const base = { tipo: 'membership', autor: { tipo: 'discord_sync' } } as const;
    expect(fraseDoHistorico(entrada({ ...base, de: 'none', para: 'member' }))).toBe(
      'Marcos Membro passou a ser membro (Conferência com o Discord).',
    );
    expect(fraseDoHistorico(entrada({ ...base, de: 'member', para: 'none' }))).toBe(
      'Marcos Membro deixou de ser membro (Conferência com o Discord).',
    );
  });
});

describe('dataDoHistorico', () => {
  it('usa o fuso do clã e o formato curto do painel', () => {
    expect(dataDoHistorico('2026-12-04T18:42:00Z')).toBe('4 dez. 2026, 15:42');
  });

  it('a virada do dia respeita America/Sao_Paulo (UTC-3)', () => {
    expect(dataDoHistorico('2026-12-05T02:30:00Z')).toBe('4 dez. 2026, 23:30');
  });
});

describe('página do histórico (?pagina=)', () => {
  it('lê a página da URL e volta para 1 no que não vale', () => {
    expect(lerPaginaHistorico({ pagina: '3' })).toBe(3);
    expect(lerPaginaHistorico({})).toBe(1);
    expect(lerPaginaHistorico({ pagina: '0' })).toBe(1);
    expect(lerPaginaHistorico({ pagina: 'abc' })).toBe(1);
    expect(lerPaginaHistorico({ pagina: ['2', '5'] })).toBe(2);
  });

  it('tem teto, para a API nunca receber um deslocamento absurdo', () => {
    expect(lerPaginaHistorico({ pagina: '99999999999' })).toBe(100_000);
  });

  it('o endereço da página 1 não leva query e as outras levam ?pagina=n', () => {
    expect(hrefHistorico(1)).toBe('/admin/papeis/historico');
    expect(hrefHistorico(2)).toBe('/admin/papeis/historico?pagina=2');
  });
});
