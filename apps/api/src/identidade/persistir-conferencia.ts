import { Logger } from '@nestjs/common';
import type { Conferencia } from '@blog/shared/auth';
import type { Prisma, Profile } from '../generated/prisma/client.js';
import { aplicarConferencia, type ResultadoConferencia } from './conferencia.js';

const logger = new Logger('PersistirConferencia');

export interface OpcoesPersistencia {
  // Quem pediu a conferência: só entra no log (o histórico de membro é sempre `discord_sync`, D-11).
  ator: 'login' | 'rotina';
  cargosMembro: string[];
  // Só o login promove (bootstrap D-09): papel novo, gravado no histórico com `actor_kind = 'bootstrap'`.
  roleNovo?: 'admin' | null;
  agora?: Date;
}

export interface Persistido {
  perfil: Profile;
  conferencia: Conferencia;
}

// Aplica o resultado do Discord a um perfil já travado (`FOR UPDATE`): campos, `@` (D-20) e histórico
// de membro. Login e rotina diária passam por aqui, para nunca divergirem.
export async function persistirConferencia(
  tx: Prisma.TransactionClient,
  perfil: Profile,
  resultado: ResultadoConferencia,
  opcoes: OpcoesPersistencia,
): Promise<Persistido> {
  const conferido = aplicarConferencia(
    perfil,
    resultado,
    { cargosMembro: opcoes.cargosMembro },
    opcoes.agora ?? new Date(),
  );
  if (resultado.tipo === 'falha') {
    // O id interno basta para achar a pessoa; nunca o token (D-04, T-03-21).
    logger.warn(
      `Conferência mantida (${opcoes.ator}): perfil=${perfil.id} motivo=${resultado.motivo}`,
    );
  }
  const { handleCandidato, ...campos } = conferido.campos;
  const handle = await resolverHandle(tx, perfil, handleCandidato);
  const role = opcoes.roleNovo ?? null;

  const atualizado = await tx.profile.update({
    where: { id: perfil.id },
    data: { ...campos, handle, ...(role === null ? {} : { role }) },
  });
  if (role !== null) {
    await tx.roleChange.create({
      data: {
        actorKind: 'bootstrap',
        targetProfileId: perfil.id,
        kind: 'role',
        fromValue: perfil.role,
        toValue: role,
      },
    });
  }
  if (conferido.mudancaDeMembro !== null) {
    const entrou = conferido.mudancaDeMembro === 'entrou';
    await tx.roleChange.create({
      data: {
        actorKind: 'discord_sync',
        targetProfileId: perfil.id,
        kind: 'membership',
        fromValue: entrou ? 'none' : 'member',
        toValue: entrou ? 'member' : 'none',
      },
    });
  }
  return { perfil: atualizado, conferencia: conferido.conferencia };
}

// D-20: o `@` antigo fica guardado para redirecionar e quem estava com o `@` novo cai para u<id>.
async function resolverHandle(
  tx: Prisma.TransactionClient,
  perfil: { id: string; handle: string },
  candidato: string | undefined,
): Promise<string> {
  if (candidato === undefined || candidato === perfil.handle) return perfil.handle;
  const dono = await tx.profile.findUnique({ where: { handle: candidato } });
  if (dono !== null && dono.id !== perfil.id) {
    await tx.profile.update({ where: { id: dono.id }, data: { handle: `u${dono.discordId}` } });
  }
  // O `@` provisório u<id> nunca vira redirecionamento. O app_api não apaga linhas de
  // profile_handles; o `@` atual de um perfil sempre vence o redirecionamento na busca.
  if (!/^u\d+$/.test(perfil.handle)) {
    await tx.$executeRaw`
      INSERT INTO profile_handles (handle, profile_id) VALUES (${perfil.handle}, ${perfil.id}::uuid)
      ON CONFLICT (handle) DO UPDATE SET profile_id = EXCLUDED.profile_id, retired_at = now()`;
  }
  return candidato;
}
