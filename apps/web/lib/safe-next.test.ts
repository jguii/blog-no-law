import { describe, expect, it } from 'vitest';
import { caminhoSeguro, conviteParaEntrar, ehCaminhoInterno } from './safe-next';

const HOSTIS = [
  '//evil.com',
  '/\\evil.com',
  'https://evil.com',
  'javascript:alert(1)',
  '/%0d%0aSet-Cookie',
  '/\r\nSet-Cookie: x=1',
  '/auth/callback',
  '/entrar?erro=falha',
  '',
  undefined,
  '/' + 'a'.repeat(600),
];

describe('caminhoSeguro (D-23, T-03-64)', () => {
  it('mantém caminhos internos', () => {
    expect(caminhoSeguro('/sobre')).toBe('/sobre');
    expect(caminhoSeguro('/sobre?x=1#y')).toBe('/sobre?x=1#y');
  });

  it('mantém destinos com `:` na query e rotas que só começam com /entrar (IN-07)', () => {
    for (const ok of [
      '/status?x=1:2',
      '/a?u=https://x.com',
      '/membros/@zeca?ref=a:b',
      '/entrarX',
      '/entrar-no-clube',
    ]) {
      expect(caminhoSeguro(ok), ok).toBe(ok);
    }
  });

  it('manda /entrar e /auth, com ou sem sufixo, para a capa (evita laço)', () => {
    for (const ruim of [
      '/entrar',
      '/entrar/x',
      '/entrar?next=/',
      '/entrar#x',
      '/auth',
      '/auth#x',
    ]) {
      expect(caminhoSeguro(ruim), ruim).toBe('/');
    }
  });

  it.each(HOSTIS.map((h) => [String(h), h]))('%s vira /', (_nome, valor) => {
    expect(caminhoSeguro(valor as string | undefined)).toBe('/');
  });
});

describe('ehCaminhoInterno (WR-12)', () => {
  it('aceita caminhos do próprio site, inclusive os que o login usa', () => {
    for (const ok of ['/', '/sobre?x=1#y', '/entrar?erro=falha', '/auth/callback']) {
      expect(ehCaminhoInterno(ok), ok).toBe(true);
    }
  });

  it('rejeita o que o navegador leria como outro site', () => {
    for (const ruim of [
      '//evil.com',
      '/\\evil.com',
      '/\t/evil.com',
      '/\n/evil.com',
      '/\r/evil.com',
      '/\u0000/x',
      '/\u007f/x',
      '/%0d%0aSet-Cookie',
      '/%00',
      'https://evil.com',
      'sobre',
      '',
      undefined,
      null,
      42,
    ]) {
      expect(ehCaminhoInterno(ruim), String(ruim)).toBe(false);
    }
  });
});

describe('conviteParaEntrar (D-31, T-03-75)', () => {
  it('com sessão devolve null', () => {
    expect(conviteParaEntrar(true, '/sobre')).toBeNull();
  });

  it('sem sessão codifica o caminho atual', () => {
    expect(conviteParaEntrar(false, '/sobre')).toBe('/entrar?next=%2Fsobre');
    expect(conviteParaEntrar(false, '/sobre?x=1#y')).toBe('/entrar?next=%2Fsobre%3Fx%3D1%23y');
  });

  it.each(['//evil.com', 'https://evil.com', '/entrar?erro=falha', '', undefined])(
    'caminho hostil %s vira next=/',
    (valor) => {
      expect(conviteParaEntrar(false, valor)).toBe('/entrar?next=%2F');
    },
  );

  it('ida e volta: o next lido do convite é o caminhoSeguro do caminho atual', () => {
    for (const caminho of ['/sobre', '/sobre?x=1#y', ...HOSTIS]) {
      const convite = conviteParaEntrar(false, caminho as string | undefined);
      const next = new URL(convite as string, 'http://x').searchParams.get('next');
      expect(caminhoSeguro(next)).toBe(caminhoSeguro(caminho as string | undefined));
    }
  });
});
