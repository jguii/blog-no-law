import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Papel } from '@blog/shared/auth';
import { podePublicar } from '@blog/shared/auth';
import { avatarUrl } from '@blog/shared/perfil';
import type { Pessoa, PessoasResponse, Publicacao, ResultadoMudanca } from '@blog/shared/papeis';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface LinhaPerfil {
  id: string;
  discordId: string;
  handle: string;
  displayName: string;
  avatarGuildHash: string | null;
  avatarUserHash: string | null;
  role: string;
  clanMember: boolean;
  publishBlocked: boolean;
  lastCheckedAt: Date | null;
  lastCheckFailedAt: Date | null;
}

@Injectable()
export class PapeisService {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private banco(): PrismaService {
    if (this.prisma === undefined) throw new ServiceUnavailableException();
    return this.prisma;
  }

  private paraPessoa(p: LinhaPerfil): Pessoa {
    const role = p.role as Papel;
    const pode = podePublicar({ role, clanMember: p.clanMember, publishBlocked: p.publishBlocked });
    let publicacao: Publicacao = pode ? 'liberada' : 'sem_permissao';
    if (p.publishBlocked && role === 'none') publicacao = 'bloqueada';
    return {
      id: p.id,
      handle: p.handle,
      nome: p.displayName,
      avatarUrl: avatarUrl({
        discordId: p.discordId,
        guildId: this.env.DISCORD_GUILD_ID ?? '',
        avatarServidor: p.avatarGuildHash,
        avatarGlobal: p.avatarUserHash,
      }),
      papel: role,
      membro: p.clanMember,
      conferido: p.lastCheckedAt !== null,
      publicacao,
      ultimaConferencia: p.lastCheckedAt?.toISOString() ?? null,
      ultimaFalhou:
        p.lastCheckFailedAt !== null &&
        (p.lastCheckedAt === null || p.lastCheckFailedAt > p.lastCheckedAt),
    };
  }

  // Tracer: todas as pessoas, admin primeiro. Filtros e paginação vêm na tarefa seguinte.
  async listarPessoas(): Promise<PessoasResponse> {
    const perfis = await this.banco().profile.findMany();
    const ordem = (p: LinhaPerfil): number =>
      p.role === 'admin' ? 0 : p.role === 'moderator' ? 1 : p.clanMember ? 2 : 3;
    const itens = perfis
      .sort((a, b) => ordem(a) - ordem(b) || a.displayName.localeCompare(b.displayName))
      .map((p) => this.paraPessoa(p));
    return {
      itens,
      total: itens.length,
      totalFiltrado: itens.length,
      pagina: 1,
      paginas: 1,
      ultimaConferenciaGeral: null,
    };
  }

  // D-10/D-11: lock do último admin, alvo travado, UPDATE e histórico na mesma transação.
  async mudarPapel(atorId: string, alvoId: string, papel: Papel): Promise<ResultadoMudanca> {
    return this.banco().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))`;
      const achados = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM profiles WHERE id = ${alvoId}::uuid FOR UPDATE`;
      if (achados.length === 0) throw new NotFoundException({ codigo: 'nao_encontrado' });
      const alvo = await tx.profile.findUniqueOrThrow({ where: { id: alvoId } });
      const atualizado = await tx.profile.update({ where: { id: alvoId }, data: { role: papel } });
      await tx.roleChange.create({
        data: {
          actorKind: 'admin',
          actorProfileId: atorId,
          targetProfileId: alvoId,
          kind: 'role',
          fromValue: alvo.role,
          toValue: papel,
        },
      });
      return { pessoa: this.paraPessoa(atualizado), rebaixouASiMesmo: false };
    });
  }
}
