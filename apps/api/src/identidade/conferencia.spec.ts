import { describe, expect, it } from 'vitest';
import { aplicarConferencia, type EstadoPerfil } from './conferencia.js';

const DISCORD_ID = '777000111222333444';
const CARGO = '222222222222222222';
const OUTRO_CARGO = '333333333333333333';
const CONFIG = { cargosMembro: [CARGO] };
const AGORA = new Date('2026-12-10T12:00:00Z');
const ANTES = new Date('2026-12-01T12:00:00Z');

const usuario = {
  id: DISCORD_ID,
  username: 'Fulano_Dev',
  globalName: 'Fulano Global',
  avatar: 'a'.repeat(32),
};

function perfil(extra: Partial<EstadoPerfil> = {}): EstadoPerfil {
  return { discordId: DISCORD_ID, clanMember: false, lastCheckedAt: ANTES, ...extra };
}

const noServidor = (cargos: string[], nick: string | null = null) =>
  ({
    tipo: 'no_servidor',
    cargos,
    nick,
    avatarServidor: 'b'.repeat(32),
    usuario,
  }) as const;

describe('aplicarConferencia', () => {
  it('no servidor com cargo de membro: vira membro e guarda os cargos (D-01)', () => {
    const r = aplicarConferencia(perfil(), noServidor([CARGO, OUTRO_CARGO]), CONFIG, AGORA);
    expect(r.campos).toMatchObject({
      clanMember: true,
      discordRoleIds: [CARGO, OUTRO_CARGO],
      lastCheckedAt: AGORA,
      lastCheckFailedAt: null,
    });
    expect(r.mudancaDeMembro).toBe('entrou');
    expect(r.conferencia).toBe('ok');
  });

  it('no servidor só com cargos que não são de membro: não é membro (D-01)', () => {
    const r = aplicarConferencia(perfil(), noServidor([OUTRO_CARGO]), CONFIG, AGORA);
    expect(r.campos.clanMember).toBe(false);
    expect(r.mudancaDeMembro).toBeNull();
  });

  it('quem era membro e perdeu o cargo sai (D-03)', () => {
    const r = aplicarConferencia(
      perfil({ clanMember: true }),
      noServidor([OUTRO_CARGO]),
      CONFIG,
      AGORA,
    );
    expect(r.campos.clanMember).toBe(false);
    expect(r.mudancaDeMembro).toBe('saiu');
  });

  it('fora do servidor: deixa de ser membro, zera cargos e avatar do servidor', () => {
    const r = aplicarConferencia(
      perfil({ clanMember: true }),
      { tipo: 'fora', usuario },
      CONFIG,
      AGORA,
    );
    expect(r.campos).toMatchObject({
      clanMember: false,
      discordRoleIds: [],
      avatarGuildHash: null,
      avatarUserHash: usuario.avatar,
      lastCheckedAt: AGORA,
      lastCheckFailedAt: null,
    });
    expect(r.mudancaDeMembro).toBe('saiu');
    expect(r.conferencia).toBe('ok');
  });

  it('fora do servidor sem dados do usuário: não mexe em nome nem em @', () => {
    const r = aplicarConferencia(perfil(), { tipo: 'fora', usuario: null }, CONFIG, AGORA);
    expect(r.campos.displayName).toBeUndefined();
    expect(r.campos.handleCandidato).toBeUndefined();
  });

  it('falha com perfil já conferido: só marca a tentativa e mantém o estado (D-04)', () => {
    const r = aplicarConferencia(
      perfil({ clanMember: true }),
      { tipo: 'falha', motivo: 'rede' },
      CONFIG,
      AGORA,
    );
    expect(r.campos).toEqual({ lastCheckFailedAt: AGORA });
    expect(r.mudancaDeMembro).toBeNull();
    expect(r.conferencia).toBe('falhou');
  });

  it('falha sem perfil: comum e nunca conferido', () => {
    const r = aplicarConferencia(null, { tipo: 'falha', motivo: 'token' }, CONFIG, AGORA);
    expect(r.campos.clanMember).toBe(false);
    expect(r.mudancaDeMembro).toBeNull();
    expect(r.conferencia).toBe('nunca');
  });

  it('falha com perfil nunca conferido: nunca', () => {
    const r = aplicarConferencia(
      perfil({ lastCheckedAt: null }),
      { tipo: 'falha', motivo: 'servidor' },
      CONFIG,
      AGORA,
    );
    expect(r.campos.clanMember).toBeUndefined();
    expect(r.conferencia).toBe('nunca');
  });

  it('comum novo não gera mudança de membro', () => {
    const r = aplicarConferencia(null, { tipo: 'fora', usuario }, CONFIG, AGORA);
    expect(r.mudancaDeMembro).toBeNull();
  });

  it('nome segue apelido, nome global, username (D-17) e o @ vem do username', () => {
    const comNick = aplicarConferencia(perfil(), noServidor([], 'Apelido'), CONFIG, AGORA);
    expect(comNick.campos.displayName).toBe('Apelido');
    expect(comNick.campos.handleCandidato).toBe('fulano_dev');
    const semNick = aplicarConferencia(perfil(), noServidor([]), CONFIG, AGORA);
    expect(semNick.campos.displayName).toBe('Fulano Global');
  });

  it('username fora do padrão cai para u<id>', () => {
    const r = aplicarConferencia(
      perfil(),
      { ...noServidor([]), usuario: { ...usuario, username: 'Nome Com Espaço!' } },
      CONFIG,
      AGORA,
    );
    expect(r.campos.handleCandidato).toBe(`u${DISCORD_ID}`);
  });
});
