import { Inject, Injectable, Optional } from '@nestjs/common';
import { DiscordAPIError, RateLimitError, REST } from '@discordjs/rest';
import { Routes } from 'discord-api-types/v10';
import type { APIGuildMember, APIRole, APIUser } from 'discord-api-types/v10';
import { APP_ENV, type AppEnv } from '../config/env.js';

export const DISCORD_CLIENT = Symbol('DISCORD_CLIENT');
// Só para testes: prazo e tentativas do cliente REST.
export const DISCORD_REST_OPCOES = Symbol('DISCORD_REST_OPCOES');

export interface UsuarioDiscord {
  id: string;
  username: string;
  globalName: string | null;
  avatar: string | null;
}

export type MotivoFalha = 'token' | 'acesso' | 'limite' | 'rede' | 'servidor';

export type ResultadoMembro =
  | {
      tipo: 'no_servidor';
      cargos: string[];
      nick: string | null;
      avatarServidor: string | null;
      usuario: UsuarioDiscord;
    }
  | { tipo: 'fora' }
  | { tipo: 'falha'; motivo: MotivoFalha };

export interface CargoDoServidor {
  id: string;
  name: string;
  colorPrimary: number;
  position: number;
  managed: boolean;
}

export type ResultadoCargos = CargoDoServidor[] | { tipo: 'falha'; motivo: MotivoFalha };

export interface DiscordClient {
  buscarMembro(discordId: string): Promise<ResultadoMembro>;
  listarCargos(): Promise<ResultadoCargos>;
  buscarUsuario(discordId: string): Promise<UsuarioDiscord | null | 'falha'>;
}

export interface DiscordRestOpcoes {
  timeout: number;
  retries: number;
}

// 10007 Unknown Member (saiu do servidor) e 10013 Unknown User (a conta do Discord foi apagada):
// nos dois casos a pessoa não está mais no clã, então a conferência conclui "fora" (D-02, D-03).
const FORA_DO_SERVIDOR = new Set([10007, 10013]);

// Espera máxima por um 429 do Discord. Acima disso o cliente rejeita na hora (motivo 'limite') em
// vez de dormir até o Discord liberar: o login e a ressincronização não podem ficar pendurados e
// caem no ramo D-04 (falha mantém o estado). Esperas curtas ainda são absorvidas pelo cliente.
const ESPERA_MAXIMA_429_MS = 2_000;

function paraUsuario(user: APIUser): UsuarioDiscord {
  return {
    id: user.id,
    username: user.username,
    globalName: user.global_name ?? null,
    avatar: user.avatar ?? null,
  };
}

function motivoDoErro(error: unknown): MotivoFalha {
  if (error instanceof RateLimitError) return 'limite';
  if (error instanceof DiscordAPIError) {
    if (error.status === 401) return 'token';
    if (error.status === 403) return 'acesso';
    if (error.status === 429) return 'limite';
    return 'servidor';
  }
  const status = (error as { status?: number } | null)?.status;
  if (status === 429) return 'limite';
  if (typeof status === 'number' && status >= 500) return 'servidor';
  return 'rede';
}

// Leitura da guilda com o token do bot (sem gateway, sem intent privilegiada). Sem token ou sem
// guilda configurados, falha fechada: nunca concede nem tira estado (D-04).
@Injectable()
export class DiscordRestClient implements DiscordClient {
  private readonly rest: REST | null;
  private readonly guildId: string | undefined;
  private readonly token: string | undefined;

  constructor(
    @Inject(APP_ENV) env: AppEnv,
    @Optional() @Inject(DISCORD_REST_OPCOES) opcoes?: DiscordRestOpcoes,
  ) {
    this.guildId = env.DISCORD_GUILD_ID;
    this.token = env.DISCORD_BOT_TOKEN;
    this.rest =
      env.DISCORD_BOT_TOKEN === undefined || env.DISCORD_GUILD_ID === undefined
        ? null
        : new REST({
            version: '10',
            api: env.DISCORD_API_BASE,
            timeout: opcoes?.timeout ?? 10_000,
            retries: opcoes?.retries ?? 2,
            // O padrão (`null`) dorme sem teto em 429, fora do `timeout` e dos `retries`.
            rejectOnRateLimit: (dados) =>
              Math.max(dados.timeToReset, dados.retryAfter) > ESPERA_MAXIMA_429_MS,
          }).setToken(env.DISCORD_BOT_TOKEN);
  }

  async buscarMembro(discordId: string): Promise<ResultadoMembro> {
    if (this.rest === null || this.guildId === undefined) return { tipo: 'falha', motivo: 'token' };
    try {
      const membro = (await this.rest.get(
        Routes.guildMember(this.guildId, discordId),
      )) as APIGuildMember;
      if (membro.user === undefined) return { tipo: 'falha', motivo: 'servidor' };
      return {
        tipo: 'no_servidor',
        cargos: membro.roles,
        nick: membro.nick ?? null,
        avatarServidor: membro.avatar ?? null,
        usuario: paraUsuario(membro.user),
      };
    } catch (error) {
      if (error instanceof DiscordAPIError && FORA_DO_SERVIDOR.has(Number(error.code)))
        return { tipo: 'fora' };
      this.restaurarToken();
      return { tipo: 'falha', motivo: motivoDoErro(error) };
    }
  }

  // Cargos do servidor (nome, cor, posição): `GET /guilds/{id}/roles`, sem intent privilegiada.
  async listarCargos(): Promise<ResultadoCargos> {
    if (this.rest === null || this.guildId === undefined) return { tipo: 'falha', motivo: 'token' };
    try {
      const cargos = (await this.rest.get(Routes.guildRoles(this.guildId))) as APIRole[];
      if (!Array.isArray(cargos)) return { tipo: 'falha', motivo: 'servidor' };
      return cargos.map((cargo) => ({
        id: cargo.id,
        name: cargo.name,
        // `colors.primary_color` é o campo novo; `color` está obsoleto e fica de reserva.
        colorPrimary: cargo.colors?.primary_color ?? cargo.color ?? 0,
        position: cargo.position,
        managed: cargo.managed ?? false,
      }));
    } catch (error) {
      this.restaurarToken();
      return { tipo: 'falha', motivo: motivoDoErro(error) };
    }
  }

  // O @discordjs/rest apaga o token depois de um 401. Sem restaurar, um 401 passageiro deixaria
  // todas as chamadas seguintes falhando até reiniciar a API.
  private restaurarToken(): void {
    if (this.rest !== null && this.token !== undefined) this.rest.setToken(this.token);
  }

  async buscarUsuario(discordId: string): Promise<UsuarioDiscord | null | 'falha'> {
    if (this.rest === null) return 'falha';
    try {
      return paraUsuario((await this.rest.get(Routes.user(discordId))) as APIUser);
    } catch (error) {
      this.restaurarToken();
      if (error instanceof DiscordAPIError && error.status === 404) return null;
      return 'falha';
    }
  }
}
