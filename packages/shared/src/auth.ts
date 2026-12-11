import { z } from './zod.js';
import { handleSchema } from './perfil.js';

// Contrato único de papel, permissão e sessão (SDD): a API calcula e o web só lê.
// O papel do blog mora em `profiles.role`. `membro` NÃO é papel: vem do cargo do Discord
// (`clanMember`) e nunca é concedido à mão (D-05, D-07).
// Regra de evolução: campo novo entra SEMPRE como opcional (ver status.ts).

// Mesmos valores do CHECK de profiles.role; o teste de integração garante a igualdade.
export const PAPEIS = ['none', 'moderator', 'admin'] as const;
export const papelSchema = z.enum(PAPEIS);
export type Papel = z.infer<typeof papelSchema>;

export interface PermissaoPublicar {
  role: Papel;
  clanMember: boolean;
  publishBlocked: boolean;
}

// Moderador e admin publicam independentemente do cargo do Discord e do bloqueio (D-06).
// Sem papel, publica quem tem o cargo do clã e não foi bloqueado (D-01, D-08).
export function podePublicar({ role, clanMember, publishBlocked }: PermissaoPublicar): boolean {
  if (role === 'admin' || role === 'moderator') return true;
  return clanMember && !publishBlocked;
}

// D-19: membros, moderadores e admins têm página pública; usuário comum não.
export function temPerfilPublico({
  role,
  clanMember,
}: Pick<PermissaoPublicar, 'role' | 'clanMember'>): boolean {
  return role !== 'none' || clanMember;
}

// Resultado da conferência do cargo no Discord: feita agora (ok), tentada e falhou (falhou)
// ou nunca concluída para este perfil (nunca).
export const conferenciaSchema = z.enum(['ok', 'falhou', 'nunca']);
export type Conferencia = z.infer<typeof conferenciaSchema>;

export const perfilResumoSchema = z.object({
  handle: handleSchema,
  nome: z.string().min(1).max(100),
  avatarUrl: z.url(),
});

// GET /me
export const meResponseSchema = z.object({
  perfil: perfilResumoSchema,
  papel: papelSchema,
  membro: z.boolean(),
  podePublicar: z.boolean(),
  temPerfilPublico: z.boolean(),
});

// POST /me/sessao
export const sessaoResponseSchema = meResponseSchema.extend({
  primeiroLogin: z.boolean(),
  conferencia: conferenciaSchema,
});

// Códigos de erro estáveis da API (campo `codigo` do corpo de erro).
export const CODIGOS_ERRO = [
  'sem_identidade_discord',
  'sem_perfil',
  'ultimo_admin',
  'bloqueio_indisponivel',
  'sincronizacao_recente',
  'nao_encontrado',
  'conta_divergente',
] as const;

export const erroApiSchema = z.object({ codigo: z.enum(CODIGOS_ERRO) });

export type PerfilResumo = z.infer<typeof perfilResumoSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
export type SessaoResponse = z.infer<typeof sessaoResponseSchema>;
export type CodigoErro = (typeof CODIGOS_ERRO)[number];
export type ErroApi = z.infer<typeof erroApiSchema>;
