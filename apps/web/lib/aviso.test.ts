import { describe, expect, it } from 'vitest';
import type { SessaoResponse } from '@blog/shared/auth';
import { avisoDoLogin } from './aviso';

function sessao(parcial: Partial<SessaoResponse> = {}): SessaoResponse {
  return {
    perfil: { handle: 'fulano', nome: 'Fulano', avatarUrl: 'https://cdn.discordapp.com/a.png' },
    papel: 'none',
    membro: false,
    podePublicar: false,
    temPerfilPublico: false,
    primeiroLogin: false,
    conferencia: 'ok',
    ...parcial,
  };
}

describe('avisoDoLogin (D-04, D-24, resposta A3)', () => {
  it('membro sem papel no primeiro login => membro', () => {
    expect(avisoDoLogin(sessao({ membro: true, primeiroLogin: true }))).toBe('membro');
  });

  it('admin no primeiro login => papel-admin', () => {
    expect(avisoDoLogin(sessao({ membro: true, papel: 'admin', primeiroLogin: true }))).toBe(
      'papel-admin',
    );
  });

  it('moderador no primeiro login => papel-moderador', () => {
    expect(avisoDoLogin(sessao({ membro: true, papel: 'moderator', primeiroLogin: true }))).toBe(
      'papel-moderador',
    );
  });

  it('quem continua comum recebe nao-membro em todo login', () => {
    expect(avisoDoLogin(sessao({ primeiroLogin: true }))).toBe('nao-membro');
    expect(avisoDoLogin(sessao({ primeiroLogin: false }))).toBe('nao-membro');
  });

  it('conferencia nunca => discord-fora, e vence nao-membro', () => {
    expect(avisoDoLogin(sessao({ conferencia: 'nunca' }))).toBe('discord-fora');
    expect(avisoDoLogin(sessao({ conferencia: 'nunca', primeiroLogin: true }))).toBe(
      'discord-fora',
    );
  });

  it('login repetido de membro => null', () => {
    expect(avisoDoLogin(sessao({ membro: true }))).toBeNull();
    expect(avisoDoLogin(sessao({ membro: true, papel: 'admin' }))).toBeNull();
  });
});
