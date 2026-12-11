import type { Conferencia } from '@blog/shared/auth';
import { nomeExibido, normalizarHandle } from '@blog/shared/perfil';
import type { ResultadoMembro, UsuarioDiscord } from '../discord/discord.client.js';

// Regras puras da conferência do cargo (D-01, D-03, D-04, D-17). Login e rotina diária (03-08)
// usam esta mesma função, para nunca divergirem.

export interface EstadoPerfil {
  discordId: string;
  clanMember: boolean;
  lastCheckedAt: Date | null;
}

export type ResultadoConferencia =
  | Extract<ResultadoMembro, { tipo: 'no_servidor' | 'falha' }>
  | { tipo: 'fora'; usuario: UsuarioDiscord | null };

export interface ConfigConferencia {
  cargosMembro: string[];
}

export interface CamposConferidos {
  clanMember?: boolean;
  discordRoleIds?: string[];
  avatarGuildHash?: string | null;
  avatarUserHash?: string | null;
  displayName?: string;
  // `@` desejado, já normalizado; o serviço resolve conflitos (D-20).
  handleCandidato?: string;
  lastCheckedAt?: Date;
  lastCheckFailedAt: Date | null;
}

export interface Conferido {
  campos: CamposConferidos;
  mudancaDeMembro: 'entrou' | 'saiu' | null;
  conferencia: Conferencia;
}

export function aplicarConferencia(
  atual: EstadoPerfil | null,
  resultado: ResultadoConferencia,
  config: ConfigConferencia,
  agora: Date,
): Conferido {
  if (resultado.tipo === 'no_servidor') {
    const clanMember = resultado.cargos.some((cargo) => config.cargosMembro.includes(cargo));
    const { usuario } = resultado;
    const discordId = atual?.discordId ?? usuario.id;
    return {
      campos: {
        clanMember,
        discordRoleIds: resultado.cargos,
        avatarGuildHash: resultado.avatarServidor,
        avatarUserHash: usuario.avatar,
        displayName: nomeExibido({
          nick: resultado.nick,
          globalName: usuario.globalName,
          username: usuario.username,
          discordId,
        }),
        handleCandidato: normalizarHandle(usuario.username, discordId),
        lastCheckedAt: agora,
        lastCheckFailedAt: null,
      },
      mudancaDeMembro: mudanca(atual?.clanMember ?? false, clanMember),
      conferencia: 'ok',
    };
  }
  if (resultado.tipo === 'fora') {
    const { usuario } = resultado;
    const dadosDoUsuario: Partial<CamposConferidos> =
      usuario === null
        ? {}
        : {
            avatarUserHash: usuario.avatar,
            displayName: nomeExibido({
              globalName: usuario.globalName,
              username: usuario.username,
              discordId: atual?.discordId ?? usuario.id,
            }),
            handleCandidato: normalizarHandle(usuario.username, atual?.discordId ?? usuario.id),
          };
    return {
      campos: {
        clanMember: false,
        discordRoleIds: [],
        avatarGuildHash: null,
        ...dadosDoUsuario,
        lastCheckedAt: agora,
        lastCheckFailedAt: null,
      },
      mudancaDeMembro: mudanca(atual?.clanMember ?? false, false),
      conferencia: 'ok',
    };
  }
  // Falha do Discord (D-04): nunca concede nem tira estado. Só marca a tentativa; sem perfil,
  // a pessoa entra como comum.
  return {
    campos:
      atual === null
        ? { clanMember: false, lastCheckFailedAt: agora }
        : { lastCheckFailedAt: agora },
    mudancaDeMembro: null,
    conferencia: atual?.lastCheckedAt ? 'falhou' : 'nunca',
  };
}

function mudanca(antes: boolean, depois: boolean): 'entrou' | 'saiu' | null {
  if (antes === depois) return null;
  return depois ? 'entrou' : 'saiu';
}
