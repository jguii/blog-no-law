import { describe, expect, it } from 'vitest';
import {
  cargoDiscordSchema,
  insigniasResponseSchema,
  resultadoSincronizacaoSchema,
  salvarInsigniasBodySchema,
  sincronizacaoSchema,
} from './insignias.js';

const ID = '123456789012345678';

describe('contratos de insígnias e sincronização', () => {
  it('cargoDiscordSchema limita a cor a 24 bits e exige inteiros', () => {
    const base = {
      id: ID,
      nome: 'Fundador',
      cor: 0xff0000,
      posicao: 3,
      visivel: false,
      daMembro: true,
    };
    expect(cargoDiscordSchema.safeParse(base).success).toBe(true);
    expect(cargoDiscordSchema.safeParse({ ...base, cor: 0x1000000 }).success).toBe(false);
    expect(cargoDiscordSchema.safeParse({ ...base, cor: -1 }).success).toBe(false);
    expect(cargoDiscordSchema.safeParse({ ...base, posicao: 1.5 }).success).toBe(false);
    expect(cargoDiscordSchema.safeParse({ ...base, id: 'abc' }).success).toBe(false);
  });

  it('insigniasResponseSchema aceita lidosEm nulo', () => {
    expect(insigniasResponseSchema.safeParse({ cargos: [], lidosEm: null }).success).toBe(true);
    expect(insigniasResponseSchema.safeParse({ cargos: [], lidosEm: 'ontem' }).success).toBe(false);
  });

  it('salvarInsigniasBodySchema recusa campo extra, ids inválidos e mais de 250', () => {
    expect(salvarInsigniasBodySchema.safeParse({ visiveis: [ID] }).success).toBe(true);
    expect(salvarInsigniasBodySchema.safeParse({ visiveis: [ID], x: 1 }).success).toBe(false);
    expect(salvarInsigniasBodySchema.safeParse({ visiveis: ['1'] }).success).toBe(false);
    expect(salvarInsigniasBodySchema.safeParse({ visiveis: Array(251).fill(ID) }).success).toBe(
      false,
    );
  });

  it('sincronizacaoSchema aceita datas ISO ou nulo', () => {
    expect(
      sincronizacaoSchema.safeParse({ ultimaConferenciaGeral: null, cargosLidosEm: null }).success,
    ).toBe(true);
    expect(
      sincronizacaoSchema.safeParse({
        ultimaConferenciaGeral: '2026-12-11T10:00:00.000Z',
        cargosLidosEm: null,
      }).success,
    ).toBe(true);
  });

  it('resultadoSincronizacaoSchema aceita só os três status', () => {
    const base = { total: 2, conferidos: 1, falhas: 1, cargos: 4 };
    for (const status of ['ok', 'parcial', 'falhou'])
      expect(resultadoSincronizacaoSchema.safeParse({ ...base, status }).success).toBe(true);
    expect(resultadoSincronizacaoSchema.safeParse({ ...base, status: 'x' }).success).toBe(false);
    expect(
      resultadoSincronizacaoSchema.safeParse({ ...base, status: 'ok', total: -1 }).success,
    ).toBe(false);
  });
});
