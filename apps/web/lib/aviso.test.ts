import { describe, expect, it } from 'vitest';
import type { SessaoResponse } from '@blog/shared/auth';
import { avisoDoLogin, desfechoDoLogin } from './aviso';
import type { CallApiResult } from './api';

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

describe('desfechoDoLogin (T-03-65)', () => {
  const ok = { ok: true, status: 200, dados: sessao() } as CallApiResult<SessaoResponse>;
  const http = (status: number): CallApiResult<SessaoResponse> => ({
    ok: false,
    motivo: 'http',
    status,
  });

  it('200 => ok', () => {
    expect(desfechoDoLogin(ok)).toEqual({ tipo: 'ok' });
  });

  it.each([401, 403, 409])('%i => falha com sessão encerrada', (status) => {
    expect(desfechoDoLogin(http(status))).toEqual({ tipo: 'erro', erro: 'falha', sair: true });
  });

  it('429 => limite com sessão encerrada', () => {
    expect(desfechoDoLogin(http(429))).toEqual({ tipo: 'erro', erro: 'limite', sair: true });
  });

  it.each([
    { ok: false, motivo: 'prazo' },
    { ok: false, motivo: 'rede' },
    { ok: false, motivo: 'config' },
    { ok: false, motivo: 'http', status: 503 },
    { ok: false, motivo: 'http', status: 500 },
  ] as CallApiResult<SessaoResponse>[])('API lenta ou fora (%j) => conferindo', (r) => {
    expect(desfechoDoLogin(r)).toEqual({ tipo: 'conferindo' });
  });
});
