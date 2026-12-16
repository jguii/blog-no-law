import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { temPerfilPublico, type Papel } from '@blog/shared/auth';
import type { InsigniaPublica, RespostaMembro } from '@blog/shared/membros';
import { avatarUrl, HANDLE_PATTERN } from '@blog/shared/perfil';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

const HANDLE_REGEX = new RegExp(HANDLE_PATTERN);

@Injectable()
export class MembrosService {
  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  // Perfil público por `@`. Só o cache do banco: nunca chama o Discord. Todo caminho de "não achado"
  // (inexistente, oculto, fora do padrão) lança o mesmo 404 (D-19).
  async buscar(handleBruto: string): Promise<RespostaMembro> {
    if (this.prisma === undefined) throw new ServiceUnavailableException();
    const handle = handleBruto.toLowerCase();
    if (!HANDLE_REGEX.test(handle)) throw naoEncontrado();

    const perfil = await this.prisma.profile.findUnique({ where: { handle } });
    if (perfil === null) return this.buscarAntigo(handle);
    const role = perfil.role as Papel;
    if (!temPerfilPublico({ role, clanMember: perfil.clanMember })) throw naoEncontrado();

    const insignias = await this.insignias(perfil.discordRoleIds);
    return {
      tipo: 'perfil',
      perfil: {
        handle: perfil.handle,
        nome: perfil.displayName,
        avatarUrl: avatarUrl({
          discordId: perfil.discordId,
          guildId: this.env.DISCORD_GUILD_ID ?? '',
          avatarServidor: perfil.avatarGuildHash,
          avatarGlobal: perfil.avatarUserHash,
        }),
        papel: role === 'admin' || role === 'moderator' ? role : null,
        desde: perfil.createdAt.toISOString(),
        insignias,
      },
    };
  }

  // D-20: `@` aposentado em profile_handles aponta para o `@` atual (o `profiles.handle` vence a
  // busca, pois a tabela de antigos nunca é apagada). Perfil oculto continua sendo 404.
  private async buscarAntigo(handle: string): Promise<RespostaMembro> {
    const antigo = await this.prisma?.profileHandle.findUnique({
      where: { handle },
      include: { profile: true },
    });
    const dono = antigo?.profile;
    if (dono === undefined) throw naoEncontrado();
    if (!temPerfilPublico({ role: dono.role as Papel, clanMember: dono.clanMember })) {
      throw naoEncontrado();
    }
    return { tipo: 'movido', handle: dono.handle };
  }

  // D-15, D-16: cargos visíveis, não gerenciados, da própria pessoa, do maior para o menor.
  private async insignias(cargoIds: string[]): Promise<InsigniaPublica[]> {
    if (cargoIds.length === 0 || this.prisma === undefined) return [];
    const cargos = await this.prisma.discordRole.findMany({
      where: { id: { in: cargoIds }, showBadge: true, managed: false },
      orderBy: { position: 'desc' },
    });
    return cargos.map((c) => ({
      id: c.id,
      nome: c.name,
      cor: c.colorPrimary,
      posicao: c.position,
    }));
  }
}

function naoEncontrado(): NotFoundException {
  return new NotFoundException({ codigo: 'nao_encontrado' });
}
