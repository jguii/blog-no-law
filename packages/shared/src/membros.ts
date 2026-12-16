import { z } from './zod.js';
import { discordIdSchema, handleSchema } from './perfil.js';

// Contratos do perfil público do membro (SDD, plano 03-13): GET /membros/:handle.
// Regra de evolução: campo novo entra SEMPRE como opcional (ver status.ts).

// Insígnia: um cargo do Discord que o admin marcou como visível (D-15). `cor` é o inteiro de 24 bits
// do Discord (0 = sem cor); o ajuste de contraste por tema é do web.
export const insigniaPublicaSchema = z.object({
  id: discordIdSchema,
  nome: z.string(),
  cor: z.number().int().min(0).max(0xffffff),
  posicao: z.number().int(),
});
export type InsigniaPublica = z.infer<typeof insigniaPublicaSchema>;

export const perfilPublicoSchema = z.object({
  handle: handleSchema,
  nome: z.string().min(1).max(100),
  avatarUrl: z.url(),
  papel: z.enum(['admin', 'moderator']).nullable(),
  desde: z.iso.datetime({ offset: true }),
  insignias: z.array(insigniaPublicaSchema),
});
export type PerfilPublico = z.infer<typeof perfilPublicoSchema>;

// `movido`: o `@` pedido é um `@` antigo e o web redireciona para o atual (D-20).
export const respostaMembroSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('perfil'), perfil: perfilPublicoSchema }),
  z.object({ tipo: z.literal('movido'), handle: handleSchema }),
]);
export type RespostaMembro = z.infer<typeof respostaMembroSchema>;
