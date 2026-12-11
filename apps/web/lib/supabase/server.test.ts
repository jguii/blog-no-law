import { NextResponse } from 'next/server';
import { describe, expect, it } from 'vitest';
import { cookieOptionsFor, SESSAO_COOKIE_MAX_AGE_S } from './server';

// O pacote `server-only` não existe no projeto, então o teste importa `server.ts` direto.

describe('cookieOptionsFor (D-25: sessão persistente por 400 dias, só no servidor)', () => {
  it('SESSAO_COOKIE_MAX_AGE_S vale 400 dias em segundos', () => {
    expect(SESSAO_COOKIE_MAX_AGE_S).toBe(400 * 24 * 60 * 60);
    expect(SESSAO_COOKIE_MAX_AGE_S).toBe(34560000);
  });

  it('em https devolve httpOnly, secure, lax, path / e maxAge de 400 dias', () => {
    expect(cookieOptionsFor(new URL('https://blog.example'))).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 34560000,
    });
  });

  it('em http (E2E em 127.0.0.1) não marca secure', () => {
    expect(cookieOptionsFor(new URL('http://127.0.0.1:3200')).secure).toBe(false);
  });

  it('o Set-Cookie gerado com essas opções traz Max-Age, HttpOnly, Path, Secure e SameSite', () => {
    const res = new NextResponse(null);
    res.cookies.set('sb-127-auth-token', 'x', cookieOptionsFor(new URL('https://blog.example')));
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/Max-Age=34560000/i);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=lax/i);
  });
});
