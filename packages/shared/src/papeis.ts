import { z } from './zod.js';
import { papelSchema } from './auth.js';
import { handleSchema } from './perfil.js';

// Contratos do painel de papéis (SDD): a API valida e responde por estes schemas e o web só lê.
// Regra de evolução: campo novo entra SEMPRE como opcional (ver status.ts).

export const POR_PAGINA = 50;

// Filtro da lista (D-12). `membro` = clan_member sem papel; `comum` = sem papel e sem o cargo.
export const filtroPapelSchema = z.enum([
  'todos',
  'admin',
  'moderator',
  'membro',
  'comum',
  'bloqueada',
]);
export type FiltroPapel = z.infer<typeof filtroPapelSchema>;

const paginaSchema = z.coerce.number().int().min(1);

// GET /admin/pessoas
export const pessoasQuerySchema = z.object({
  q: z.string().trim().max(64).optional(),
  papel: filtroPapelSchema.default('todos'),
  pagina: paginaSchema.default(1),
});

export const publicacaoSchema = z.enum(['liberada', 'bloqueada', 'sem_permissao']);
export type Publicacao = z.infer<typeof publicacaoSchema>;

export const pessoaSchema = z.object({
  id: z.uuid(),
  handle: handleSchema,
  nome: z.string().min(1).max(100),
  avatarUrl: z.url(),
  papel: papelSchema,
  membro: z.boolean(),
  conferido: z.boolean(),
  publicacao: publicacaoSchema,
  ultimaConferencia: z.iso.datetime().nullable(),
  ultimaFalhou: z.boolean(),
});

export const pessoasResponseSchema = z.object({
  itens: z.array(pessoaSchema),
  total: z.number().int().min(0),
  totalFiltrado: z.number().int().min(0),
  pagina: z.number().int().min(1),
  paginas: z.number().int().min(1),
  ultimaConferenciaGeral: z.iso.datetime().nullable(),
});

// POST /admin/pessoas/:id/papel ('membro' nunca é papel: vem do cargo do Discord, D-05)
export const mudarPapelBodySchema = z.strictObject({ papel: papelSchema });

// POST /admin/pessoas/:id/publicacao
export const bloqueioBodySchema = z.strictObject({ bloqueada: z.boolean() });

export const resultadoMudancaSchema = z.object({
  pessoa: pessoaSchema,
  rebaixouASiMesmo: z.boolean(),
});

// GET /admin/historico
export const historicoQuerySchema = z.object({ pagina: paginaSchema.default(1) });

export const autorHistoricoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('pessoa'), nome: z.string(), handle: handleSchema }),
  z.object({ tipo: z.literal('bootstrap') }),
  z.object({ tipo: z.literal('discord_sync') }),
]);

export const entradaHistoricoSchema = z.object({
  id: z.uuid(),
  quando: z.iso.datetime(),
  autor: autorHistoricoSchema,
  alvo: z.object({ nome: z.string(), handle: handleSchema, avatarUrl: z.url() }),
  tipo: z.enum(['role', 'publish_block', 'membership']),
  de: z.string().nullable(),
  para: z.string(),
});

export const historicoResponseSchema = z.object({
  itens: z.array(entradaHistoricoSchema),
  pagina: z.number().int().min(1),
  temMais: z.boolean(),
});

export type PessoasQuery = z.infer<typeof pessoasQuerySchema>;
export type Pessoa = z.infer<typeof pessoaSchema>;
export type PessoasResponse = z.infer<typeof pessoasResponseSchema>;
export type MudarPapelBody = z.infer<typeof mudarPapelBodySchema>;
export type BloqueioBody = z.infer<typeof bloqueioBodySchema>;
export type ResultadoMudanca = z.infer<typeof resultadoMudancaSchema>;
export type HistoricoQuery = z.infer<typeof historicoQuerySchema>;
export type EntradaHistorico = z.infer<typeof entradaHistoricoSchema>;
export type HistoricoResponse = z.infer<typeof historicoResponseSchema>;
