import { z } from './zod.js';
import { discordIdSchema } from './perfil.js';

// Contratos de cargos/insígnias e da sincronização com o Discord (SDD).
// Regra de evolução: campo novo entra SEMPRE como opcional (ver status.ts).

const instanteSchema = z.iso.datetime({ offset: true });

export const cargoDiscordSchema = z.object({
  id: discordIdSchema,
  nome: z.string(),
  cor: z.number().int().min(0).max(0xffffff),
  posicao: z.number().int(),
  visivel: z.boolean(),
  daMembro: z.boolean(),
});
export type CargoDiscord = z.infer<typeof cargoDiscordSchema>;

// GET /admin/insignias (plano 03-21)
export const insigniasResponseSchema = z.object({
  cargos: z.array(cargoDiscordSchema),
  lidosEm: instanteSchema.nullable(),
});
export type InsigniasResponse = z.infer<typeof insigniasResponseSchema>;

// PUT /admin/insignias (plano 03-21)
export const salvarInsigniasBodySchema = z.strictObject({
  visiveis: z.array(discordIdSchema).max(250),
});
export type SalvarInsigniasBody = z.infer<typeof salvarInsigniasBodySchema>;

// GET /admin/sincronizacao
export const sincronizacaoSchema = z.object({
  ultimaConferenciaGeral: instanteSchema.nullable(),
  cargosLidosEm: instanteSchema.nullable(),
});
export type Sincronizacao = z.infer<typeof sincronizacaoSchema>;

// POST /admin/ressincronizar
export const resultadoSincronizacaoSchema = z.object({
  status: z.enum(['ok', 'parcial', 'falhou']),
  total: z.number().int().min(0),
  conferidos: z.number().int().min(0),
  falhas: z.number().int().min(0),
  cargos: z.number().int().min(0),
});
export type ResultadoSincronizacao = z.infer<typeof resultadoSincronizacaoSchema>;
