import {
  ConflictException,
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
import type { Prisma } from '../generated/prisma/client.js';
import type { AuthContext } from '../auth/decorators.js';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { DISCORD_CLIENT, type DiscordClient } from '../discord/discord.client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SUPABASE_AUTH_CLIENT, type SupabaseAuthClient } from '../supabase/supabase-auth.client.js';
import type { ResultadoConferencia } from './conferencia.js';
import { persistirConferencia } from './persistir-conferencia.js';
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

    try {
      return await this.gravar(prisma, auth.sub, discordId, resultado);
    } catch (error) {
      const unica = violacaoUnica(error);
      if (unica === null) throw error;
      if (unica.includes('discord_id')) {
        // Mesma conta do Discord com outro usuário do Supabase: não dá para resolver aqui.
        this.logger.warn('Conta do Discord já ligada a outro usuário (conta_divergente)');
        throw new ConflictException({ codigo: 'conta_divergente' });
      }
      // `@` tomado por outra chamada ao mesmo tempo: repete uma vez, já enxergando o vencedor.
      return this.gravar(prisma, auth.sub, discordId, resultado);
    }
  }

  private gravar(
    prisma: PrismaService,
    sub: string,
    discordId: string,
    resultado: ResultadoConferencia,
  ): Promise<SessaoResponse> {
    return prisma.$transaction(
      async (tx) => {
        const criados = await tx.$queryRaw<{ id: string }[]>`
          INSERT INTO profiles (auth_user_id, discord_id, handle, display_name)
          VALUES (${sub}::uuid, ${discordId}, ${`u${discordId}`}, ${`u${discordId}`})
          ON CONFLICT (auth_user_id) DO NOTHING
          RETURNING id`;
        const primeiroLogin = criados.length > 0;
        await tx.$queryRaw`SELECT id FROM profiles WHERE auth_user_id = ${sub}::uuid FOR UPDATE`;
        const perfil = await tx.profile.findUniqueOrThrow({ where: { authUserId: sub } });
        // O `discord_id` do perfil é imutável. Se o Supabase passou a devolver outra identidade
        // Discord para este usuário, o cargo e o bootstrap seriam calculados com a conta errada.
        if (perfil.discordId !== discordId) {
          this.logger.warn('Identidade do Discord diferente da do perfil (conta_divergente)');
          throw new ConflictException({ codigo: 'conta_divergente' });
        }

        const role = await this.bootstrap(tx, perfil, discordId);
        const { perfil: atualizado, conferencia } = await persistirConferencia(
          tx,
          perfil,
          resultado,
          { ator: 'login', cargosMembro: this.env.DISCORD_MEMBER_ROLE_IDS, roleNovo: role },
        );
        return {
          ...paraMeResponse(atualizado, this.env.DISCORD_GUILD_ID ?? ''),
          primeiroLogin,
          conferencia,
        };
      },
      { timeout: 10_000 },
    );
  }

  // D-09: o ID da variável vira admin só enquanto não existir nenhum admin. O lock é o mesmo do
  // trigger do último admin, então duas entradas em paralelo se serializam.
  private async bootstrap(
    tx: Prisma.TransactionClient,
    perfil: { id: string; role: string },
    discordId: string,
  ): Promise<'admin' | null> {
    if (perfil.role === 'admin' || !this.env.BOOTSTRAP_ADMIN_DISCORD_IDS.includes(discordId)) {
      return null;
    }
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('identidade:admins'))`;
    const admins = await tx.profile.count({ where: { role: 'admin' } });
    return admins === 0 ? 'admin' : null;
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

// Nome da restrição única violada (índice ou campo), ou null se o erro não é de unicidade.
function violacaoUnica(error: unknown): string | null {
  const texto = JSON.stringify(error, Object.getOwnPropertyNames(error as object)) ?? '';
  if (!/UniqueConstraintViolation|P2002|23505/.test(texto)) return null;
  return texto;
}
