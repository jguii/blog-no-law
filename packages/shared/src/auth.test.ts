import { describe, expect, it } from 'vitest';
import {
  CODIGOS_ERRO,
  PAPEIS,
  erroApiSchema,
  meResponseSchema,
  papelSchema,
  podePublicar,
  sessaoResponseSchema,
  temPerfilPublico,
} from './auth.js';

const sessaoValida = {
  perfil: {
    handle: 'zeca.silva',
    nome: 'Zeca Silva',
    avatarUrl: 'https://cdn.discordapp.com/embed/avatars/1.png',
  },
  papel: 'none',
  membro: true,
  podePublicar: true,
  temPerfilPublico: true,
  primeiroLogin: false,
  conferencia: 'ok',
};

describe('papelSchema', () => {
  it('aceita none, moderator e admin', () => {
    expect(PAPEIS).toEqual(['none', 'moderator', 'admin']);
    for (const papel of PAPEIS) expect(papelSchema.safeParse(papel).success).toBe(true);
  });

  it('recusa member: membro vem do cargo do Discord e nunca é um papel manual (D-07)', () => {
    expect(papelSchema.safeParse('member').success).toBe(false);
    expect(papelSchema.safeParse('membro').success).toBe(false);
  });
});

describe('podePublicar', () => {
  it('admin publica mesmo fora do clã e com bloqueio (D-06)', () => {
    expect(podePublicar({ role: 'admin', clanMember: false, publishBlocked: true })).toBe(true);
  });

  it('moderador publica mesmo fora do clã e com bloqueio (D-06)', () => {
    expect(podePublicar({ role: 'moderator', clanMember: false, publishBlocked: true })).toBe(true);
  });

  it('usuário sem papel, membro do clã e sem bloqueio publica', () => {
    expect(podePublicar({ role: 'none', clanMember: true, publishBlocked: false })).toBe(true);
  });

  it('o bloqueio manual vence o cargo do clã (D-08)', () => {
    expect(podePublicar({ role: 'none', clanMember: true, publishBlocked: true })).toBe(false);
  });

  it('usuário sem papel e sem cargo do clã não publica', () => {
    expect(podePublicar({ role: 'none', clanMember: false, publishBlocked: false })).toBe(false);
  });
});

describe('temPerfilPublico', () => {
  it('usuário sem papel e sem cargo não tem perfil público (D-19)', () => {
    expect(temPerfilPublico({ role: 'none', clanMember: false })).toBe(false);
  });

  it('usuário sem papel e com cargo do clã tem perfil público', () => {
    expect(temPerfilPublico({ role: 'none', clanMember: true })).toBe(true);
  });

  it.each(['moderator', 'admin'] as const)('%s sem cargo do clã tem perfil público', (role) => {
    expect(temPerfilPublico({ role, clanMember: false })).toBe(true);
  });
});

describe('sessaoResponseSchema', () => {
  it('aceita a resposta de POST /me/sessao', () => {
    expect(sessaoResponseSchema.safeParse(sessaoValida).success).toBe(true);
  });

  it.each(['ok', 'falhou', 'nunca'])('aceita conferencia %s', (conferencia) => {
    expect(sessaoResponseSchema.safeParse({ ...sessaoValida, conferencia }).success).toBe(true);
  });

  it('recusa conferencia fora de ok|falhou|nunca', () => {
    expect(sessaoResponseSchema.safeParse({ ...sessaoValida, conferencia: 'talvez' }).success).toBe(
      false,
    );
  });

  it('recusa handle fora do padrão do banco', () => {
    const perfil = { ...sessaoValida.perfil, handle: 'Zeca Silva' };
    expect(sessaoResponseSchema.safeParse({ ...sessaoValida, perfil }).success).toBe(false);
  });

  it('é a resposta de /me mais primeiroLogin e conferencia', () => {
    const { primeiroLogin: _primeiroLogin, conferencia: _conferencia, ...me } = sessaoValida;
    expect(meResponseSchema.safeParse(me).success).toBe(true);
    expect(sessaoResponseSchema.safeParse(me).success).toBe(false);
  });
});

describe('erroApiSchema', () => {
  it('aceita todos os códigos de erro publicados', () => {
    expect(CODIGOS_ERRO).toEqual([
      'sem_identidade_discord',
      'sem_perfil',
      'ultimo_admin',
      'bloqueio_indisponivel',
      'sincronizacao_recente',
      'nao_encontrado',
      'conta_divergente',
    ]);
    for (const codigo of CODIGOS_ERRO) {
      expect(erroApiSchema.safeParse({ codigo }).success).toBe(true);
    }
  });

  it('recusa código desconhecido', () => {
    expect(erroApiSchema.safeParse({ codigo: 'qualquer_coisa' }).success).toBe(false);
  });
});
