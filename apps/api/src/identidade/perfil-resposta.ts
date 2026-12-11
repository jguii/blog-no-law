import { podePublicar, temPerfilPublico, type MeResponse, type Papel } from '@blog/shared/auth';
import { avatarUrl } from '@blog/shared/perfil';

export interface PerfilParaResposta {
  discordId: string;
  handle: string;
  displayName: string;
  avatarGuildHash: string | null;
  avatarUserHash: string | null;
  role: string;
  clanMember: boolean;
  publishBlocked: boolean;
}

// Monta a resposta de /me e /me/sessao só com handle, nome, avatar e permissões (D-19, D-27).
export function paraMeResponse(perfil: PerfilParaResposta, guildId: string): MeResponse {
  const role = perfil.role as Papel;
  return {
    perfil: {
      handle: perfil.handle,
      nome: perfil.displayName,
      avatarUrl: avatarUrl({
        discordId: perfil.discordId,
        guildId,
        avatarServidor: perfil.avatarGuildHash,
        avatarGlobal: perfil.avatarUserHash,
      }),
    },
    papel: role,
    membro: perfil.clanMember,
    podePublicar: podePublicar({
      role,
      clanMember: perfil.clanMember,
      publishBlocked: perfil.publishBlocked,
    }),
    temPerfilPublico: temPerfilPublico({ role, clanMember: perfil.clanMember }),
  };
}
