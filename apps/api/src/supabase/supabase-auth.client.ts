import { Inject, Injectable, Optional } from '@nestjs/common';
import { discordIdSchema } from '@blog/shared/perfil';
import { z } from 'zod';
import { APP_ENV, type AppEnv } from '../config/env.js';

export const SUPABASE_AUTH_CLIENT = Symbol('SUPABASE_AUTH_CLIENT');
// Só para testes: prazo (ms) da chamada ao Supabase Auth.
export const SUPABASE_AUTH_OPCOES = Symbol('SUPABASE_AUTH_OPCOES');

export interface SupabaseAuthOpcoes {
  timeout: number;
}

export type IdentidadeSupabase =
  | { tipo: 'ok'; authUserId: string; discordId: string }
  | { tipo: 'sem_discord' }
  | { tipo: 'invalido' }
  | { tipo: 'falha' };

export interface SupabaseAuthClient {
  buscarIdentidade(token: string): Promise<IdentidadeSupabase>;
}

// Só `id` e `identities` entram no schema: o resto do corpo, inclusive o que o próprio usuário
// edita, nunca é lido (SEC-01, T-03-17).
const usuarioSchema = z.object({
  id: z.uuid(),
  identities: z.array(z.object({ provider: z.string(), id: z.string() })).default([]),
});

const PRAZO_MS = 5000;

// Fonte confiável da identidade: o Supabase Auth responde pelo token do próprio usuário.
@Injectable()
export class SupabaseAuthHttpClient implements SupabaseAuthClient {
  private readonly prazoMs: number;

  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Optional() @Inject(SUPABASE_AUTH_OPCOES) opcoes?: SupabaseAuthOpcoes,
  ) {
    this.prazoMs = opcoes?.timeout ?? PRAZO_MS;
  }

  async buscarIdentidade(token: string): Promise<IdentidadeSupabase> {
    const { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: chave } = this.env;
    if (base === undefined || chave === undefined) return { tipo: 'falha' };
    let res: Response;
    try {
      res = await fetch(`${base}/auth/v1/user`, {
        headers: { authorization: `Bearer ${token}`, apikey: chave },
        signal: AbortSignal.timeout(this.prazoMs),
      });
    } catch {
      return { tipo: 'falha' };
    }
    if (res.status === 401 || res.status === 403) return { tipo: 'invalido' };
    if (!res.ok) return { tipo: 'falha' };

    let corpo: unknown;
    try {
      corpo = await res.json();
    } catch {
      return { tipo: 'falha' };
    }
    const usuario = usuarioSchema.safeParse(corpo);
    if (!usuario.success) return { tipo: 'falha' };

    const discord = usuario.data.identities.find((identidade) => identidade.provider === 'discord');
    if (discord === undefined) return { tipo: 'sem_discord' };
    const discordId = discordIdSchema.safeParse(discord.id);
    if (!discordId.success) return { tipo: 'sem_discord' };
    return { tipo: 'ok', authUserId: usuario.data.id, discordId: discordId.data };
  }
}
