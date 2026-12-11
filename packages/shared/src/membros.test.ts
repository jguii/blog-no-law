import { describe, expect, it } from 'vitest';
import { insigniaPublicaSchema, perfilPublicoSchema, respostaMembroSchema } from './membros.js';

const perfil = {
  handle: 'zeca',
  nome: 'Zeca',
  avatarUrl: 'https://cdn.discordapp.com/embed/avatars/1.png',
  papel: null,
  desde: '2026-12-01T10:00:00.000Z',
  insignias: [{ id: '222222222222222222', nome: 'Veterano', cor: 0xff0000, posicao: 5 }],
};

describe('contratos do perfil público', () => {
  it('insigniaPublicaSchema limita a cor a 24 bits', () => {
    const base = { id: '222222222222222222', nome: 'A', posicao: 1 };
    expect(insigniaPublicaSchema.safeParse({ ...base, cor: 0xffffff }).success).toBe(true);
    expect(insigniaPublicaSchema.safeParse({ ...base, cor: 0x1000000 }).success).toBe(false);
    expect(insigniaPublicaSchema.safeParse({ ...base, cor: -1 }).success).toBe(false);
    expect(insigniaPublicaSchema.safeParse({ ...base, cor: 1.5 }).success).toBe(false);
  });

  it('perfilPublicoSchema aceita papel nulo, admin e moderator; recusa outros', () => {
    expect(perfilPublicoSchema.safeParse(perfil).success).toBe(true);
    expect(perfilPublicoSchema.safeParse({ ...perfil, papel: 'admin' }).success).toBe(true);
    expect(perfilPublicoSchema.safeParse({ ...perfil, papel: 'moderator' }).success).toBe(true);
    expect(perfilPublicoSchema.safeParse({ ...perfil, papel: 'none' }).success).toBe(false);
    expect(perfilPublicoSchema.safeParse({ ...perfil, handle: 'Zé' }).success).toBe(false);
  });

  it('respostaMembroSchema distingue perfil de movido', () => {
    expect(respostaMembroSchema.safeParse({ tipo: 'perfil', perfil }).success).toBe(true);
    expect(respostaMembroSchema.safeParse({ tipo: 'movido', handle: 'novo' }).success).toBe(true);
    expect(respostaMembroSchema.safeParse({ tipo: 'movido', handle: 'N' }).success).toBe(false);
    expect(respostaMembroSchema.safeParse({ tipo: 'outro' }).success).toBe(false);
  });
});
