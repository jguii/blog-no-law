import { describe, expect, it } from 'vitest';
import {
  bloqueioBodySchema,
  historicoQuerySchema,
  mudarPapelBodySchema,
  pessoasQuerySchema,
  POR_PAGINA,
} from './papeis.js';

describe('contratos do painel de papéis', () => {
  it('mudarPapelBodySchema aceita só papéis reais e nenhum campo extra (D-05)', () => {
    expect(mudarPapelBodySchema.safeParse({ papel: 'moderator' }).success).toBe(true);
    expect(mudarPapelBodySchema.safeParse({ papel: 'member' }).success).toBe(false);
    expect(mudarPapelBodySchema.safeParse({ papel: 'membro' }).success).toBe(false);
    expect(mudarPapelBodySchema.safeParse({ papel: 'admin', extra: 1 }).success).toBe(false);
  });

  it('bloqueioBodySchema exige booleano e recusa campo extra', () => {
    expect(bloqueioBodySchema.safeParse({ bloqueada: true }).success).toBe(true);
    expect(bloqueioBodySchema.safeParse({ bloqueada: 'sim' }).success).toBe(false);
    expect(bloqueioBodySchema.safeParse({ bloqueada: true, x: 1 }).success).toBe(false);
  });

  it('pessoasQuerySchema converte a página, aplica padrões e recusa filtro inválido', () => {
    expect(pessoasQuerySchema.parse({ pagina: '2' })).toEqual({ papel: 'todos', pagina: 2 });
    expect(pessoasQuerySchema.parse({ q: '  ze ' }).q).toBe('ze');
    expect(pessoasQuerySchema.safeParse({ papel: 'dono' }).success).toBe(false);
    expect(pessoasQuerySchema.safeParse({ pagina: '0' }).success).toBe(false);
    expect(pessoasQuerySchema.safeParse({ q: 'a'.repeat(65) }).success).toBe(false);
  });

  it('historicoQuerySchema converte a página e POR_PAGINA vale 50', () => {
    expect(historicoQuerySchema.parse({})).toEqual({ pagina: 1 });
    expect(historicoQuerySchema.parse({ pagina: '3' })).toEqual({ pagina: 3 });
    expect(POR_PAGINA).toBe(50);
  });
});
