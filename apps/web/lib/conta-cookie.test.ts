import { describe, expect, it } from 'vitest';
import { codificarConta, decodificarConta } from './conta-cookie';

const conta = {
  nome: 'Fulano',
  avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png',
  handle: 'fulano',
};

function b64(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

describe('conta-cookie (D-30)', () => {
  it('faz ida e volta', () => {
    expect(decodificarConta(codificarConta(conta))).toEqual(conta);
  });

  it('valor adulterado, vazio ou ausente vira null', () => {
    expect(decodificarConta('%%%nao-e-base64')).toBeNull();
    expect(decodificarConta(b64('texto').slice(2))).toBeNull();
    expect(decodificarConta('')).toBeNull();
    expect(decodificarConta(undefined)).toBeNull();
  });

  it('fora do schema vira null (avatar fora da CDN do Discord, campo faltando, http)', () => {
    expect(decodificarConta(b64({ ...conta, avatarUrl: 'https://evil.com/a.png' }))).toBeNull();
    expect(
      decodificarConta(b64({ ...conta, avatarUrl: 'http://cdn.discordapp.com/a.png' })),
    ).toBeNull();
    expect(decodificarConta(b64({ nome: 'x', handle: 'x' }))).toBeNull();
    expect(decodificarConta(b64({ ...conta, nome: '' }))).toBeNull();
  });

  it('maior que 2 KB vira null', () => {
    const grande = b64({ ...conta, nome: 'a'.repeat(3000) });
    expect(grande.length).toBeGreaterThan(2048);
    expect(decodificarConta(grande)).toBeNull();
  });
});
