import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { MeResponse, SessaoResponse } from '@blog/shared/auth';
import type { AuthContext } from '../auth/decorators.js';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { DISCORD_CLIENT, type DiscordClient } from '../discord/discord.client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SUPABASE_AUTH_CLIENT, type SupabaseAuthClient } from '../supabase/supabase-auth.client.js';
import { aplicarConferencia, type ResultadoConferencia } from './conferencia.js';
import { paraMeResponse } from './perfil-resposta.js';

@Injectable()
export class SessaoService {
  private readonly logger = new Logger(SessaoService.name);

  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(SUPABASE_AUTH_CLIENT) private readonly supabase: SupabaseAuthClient,
    @Inject(DISCORD_CLIENT) private readonly discord: DiscordClient,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private banco(): PrismaService {
    if (this.prisma === undefined) throw new ServiceUnavailableException();
    return this.prisma;
  }

  async conferirSessao(auth: AuthContext): Promise<SessaoResponse> {
    const prisma = this.banco();
    const identidade = await this.supabase.buscarIdentidade(auth.token);
    if (identidade.tipo === 'invalido') throw new UnauthorizedException();
    if (identidade.tipo === 'falha') throw new ServiceUnavailableException();
    if (identidade.tipo === 'sem_discord') {
      throw new ForbiddenException({ codigo: 'sem_identidade_discord' });
    }
    if (identidade.authUserId !== auth.sub) throw new UnauthorizedException();
    const { discordId } = identidade;

    // Discord fora da transação: a chamada de rede nunca segura conexão nem trava de linha.
    const resultado = await this.conferirNoDiscord(discordId);

    return prisma.$transaction(
      async (tx) => {
        const criados = await tx.$queryRaw<{ id: string }[]>`
          INSERT INTO profiles (auth_user_id, discord_id, handle, display_name)
          VALUES (${auth.sub}::uuid, ${discordId}, ${`u${discordId}`}, ${`u${discordId}`})
          ON CONFLICT (auth_user_id) DO NOTHING
          RETURNING id`;
        const primeiroLogin = criados.length > 0;
        await tx.$queryRaw`SELECT id FROM profiles WHERE auth_user_id = ${auth.sub}::uuid FOR UPDATE`;
        const perfil = await tx.profile.findUniqueOrThrow({ where: { authUserId: auth.sub } });

        const conferido = aplicarConferencia(
          perfil,
          resultado,
          { cargosMembro: this.env.DISCORD_MEMBER_ROLE_IDS },
          new Date(),
        );
        const { handleCandidato, ...campos } = conferido.campos;
        const atualizado = await tx.profile.update({
          where: { id: perfil.id },
          data: { ...campos, handle: handleCandidato ?? perfil.handle },
        });
        if (conferido.mudancaDeMembro !== null) {
          await tx.roleChange.create({
            data: {
              actorKind: 'discord_sync',
              targetProfileId: perfil.id,
              kind: 'membership',
              fromValue: conferido.mudancaDeMembro === 'entrou' ? 'none' : 'member',
              toValue: conferido.mudancaDeMembro === 'entrou' ? 'member' : 'none',
            },
          });
        }
        return {
          ...paraMeResponse(atualizado, this.env.DISCORD_GUILD_ID ?? ''),
          primeiroLogin,
          conferencia: conferido.conferencia,
        };
      },
      { timeout: 10_000 },
    );
  }

  async lerMe(sub: string): Promise<MeResponse> {
    const perfil = await this.banco().profile.findUnique({ where: { authUserId: sub } });
    if (perfil === null) throw new NotFoundException({ codigo: 'sem_perfil' });
    return paraMeResponse(perfil, this.env.DISCORD_GUILD_ID ?? '');
  }

  private async conferirNoDiscord(discordId: string): Promise<ResultadoConferencia> {
    const membro = await this.discord.buscarMembro(discordId);
    if (membro.tipo === 'falha') {
      this.logger.warn(`Conferência no Discord falhou: motivo=${membro.motivo}`);
      return membro;
    }
    if (membro.tipo === 'no_servidor') return membro;
    const usuario = await this.discord.buscarUsuario(discordId);
    return { tipo: 'fora', usuario: usuario === 'falha' ? null : usuario };
  }
}
