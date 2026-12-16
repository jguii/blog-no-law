import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  InsigniasResponse,
  ResultadoSincronizacao,
  Sincronizacao,
} from '@blog/shared/insignias';
import { APP_ENV, type AppEnv } from '../config/env.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { ResultadoConferencia } from '../identidade/conferencia.js';
import { persistirConferencia } from '../identidade/persistir-conferencia.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DISCORD_CLIENT,
  type CargoDoServidor,
  type DiscordClient,
  type MotivoFalha,
} from './discord.client.js';

export type OrigemSincronizacao = 'rotina' | 'admin';

type Desfecho = 'conferido' | 'falha' | 'interrompe';

// Conferência geral com o Discord (D-02): a mesma regra do login (`persistirConferencia`), para todos
// os perfis, mais a leitura dos cargos do servidor (D-15). Uma falha do Discord nunca muda o estado
// de ninguém (D-04).
@Injectable()
export class DiscordSyncService {
  private readonly logger = new Logger(DiscordSyncService.name);

  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(DISCORD_CLIENT) private readonly discord: DiscordClient,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  private banco(): PrismaService {
    if (this.prisma === undefined) throw new ServiceUnavailableException();
    return this.prisma;
  }

  async estado(): Promise<Sincronizacao> {
    const linha = await this.banco().syncState.findUnique({ where: { id: 1 } });
    return {
      ultimaConferenciaGeral: linha?.lastFullSyncAt?.toISOString() ?? null,
      cargosLidosEm: linha?.lastRolesSyncAt?.toISOString() ?? null,
    };
  }

  // Cargos que podem virar insígnia (D-15): os gerenciados (bots, integrações) nunca entram.
  // Ordem da hierarquia do Discord, posição maior primeiro (D-16).
  async listarInsignias(): Promise<InsigniasResponse> {
    const prisma = this.banco();
    const [cargos, estado] = await Promise.all([
      prisma.discordRole.findMany({
        where: { managed: false },
        orderBy: [{ position: 'desc' }, { id: 'asc' }],
      }),
      prisma.syncState.findUnique({ where: { id: 1 } }),
    ]);
    return {
      cargos: cargos.map((cargo) => ({
        id: cargo.id,
        nome: cargo.name,
        cor: cargo.colorPrimary,
        posicao: cargo.position,
        visivel: cargo.showBadge,
        daMembro: this.env.DISCORD_MEMBER_ROLE_IDS.includes(cargo.id),
      })),
      lidosEm: estado?.lastRolesSyncAt?.toISOString() ?? null,
    };
  }

  // Grava a escolha numa transação só; ID gerenciado ou desconhecido simplesmente não casa.
  async salvarInsignias(visiveis: string[]): Promise<InsigniasResponse> {
    await this.banco().$executeRaw`
      UPDATE discord_roles SET show_badge = (id = ANY(${visiveis}::text[]))
       WHERE managed = false`;
    return this.listarInsignias();
  }

  // Devolve `null` só quando a rotina não consegue a vez (outra rodada em andamento); o admin recebe 409.
  async sincronizarTudo(origem: OrigemSincronizacao): Promise<ResultadoSincronizacao | null> {
    const prisma = this.banco();
    if (!(await this.reservar(prisma, origem))) {
      if (origem === 'admin') throw new ConflictException({ codigo: 'sincronizacao_recente' });
      return null;
    }
    let resultado: ResultadoSincronizacao = {
      status: 'falhou',
      total: 0,
      conferidos: 0,
      falhas: 0,
      cargos: 0,
    };
    try {
      resultado = await this.rodar(prisma);
      return resultado;
    } finally {
      const avanca = resultado.status !== 'falhou';
      await prisma.$executeRaw`
        UPDATE sync_state
           SET last_full_sync_ended_at = now(),
               last_full_sync_at = CASE WHEN ${avanca} THEN now() ELSE last_full_sync_at END
         WHERE id = 1`;
      this.logger.log(
        `Rodada ${origem}: status=${resultado.status} total=${resultado.total} conferidos=${resultado.conferidos} falhas=${resultado.falhas} cargos=${resultado.cargos}`,
      );
    }
  }

  // Trava atômica: uma linha só, então duas rodadas nunca correm juntas. A rodada que morreu sem
  // terminar libera a vez depois de 15 min (lease); o admin ainda espera 1 min entre pedidos.
  private async reservar(prisma: PrismaService, origem: OrigemSincronizacao): Promise<boolean> {
    const linhas = await prisma.$queryRaw<{ id: number }[]>`
      UPDATE sync_state SET last_full_sync_started_at = now()
       WHERE id = 1
         AND (last_full_sync_started_at IS NULL
              OR (last_full_sync_ended_at IS NOT NULL
                  AND last_full_sync_ended_at >= last_full_sync_started_at)
              OR last_full_sync_started_at < now() - interval '15 minutes')
         AND (${origem}::text = 'rotina'
              OR last_full_sync_ended_at IS NULL
              OR last_full_sync_ended_at < now() - interval '1 minute')
      RETURNING id`;
    return linhas.length > 0;
  }

  private async rodar(prisma: PrismaService): Promise<ResultadoSincronizacao> {
    const perfis = await prisma.profile.findMany({
      select: { id: true, discordId: true },
      orderBy: { createdAt: 'asc' },
    });
    const total = perfis.length;
    const falhou = (cargos: number): ResultadoSincronizacao => ({
      status: 'falhou',
      total,
      conferidos: 0,
      falhas: total,
      cargos,
    });

    const cargos = await this.discord.listarCargos();
    if (!Array.isArray(cargos)) {
      this.logger.warn(`Leitura dos cargos falhou: motivo=${cargos.motivo}`);
      return falhou(0);
    }
    const doServidor = cargos.filter((cargo) => cargo.id !== this.env.DISCORD_GUILD_ID);
    await this.gravarCargos(prisma, doServidor);

    let conferidos = 0;
    for (const perfil of perfis) {
      const desfecho = await this.conferirPerfil(prisma, perfil.id, perfil.discordId);
      if (desfecho === 'interrompe') break;
      if (desfecho === 'conferido') conferidos += 1;
    }
    const falhas = total - conferidos;
    const status = falhas === 0 ? 'ok' : conferidos === 0 ? 'falhou' : 'parcial';
    return { status, total, conferidos, falhas, cargos: doServidor.length };
  }

  // Cargos novos entram ocultos (D-15); cargo existente atualiza sem mexer em `show_badge`;
  // cargo apagado no Discord sai.
  private async gravarCargos(prisma: PrismaService, cargos: CargoDoServidor[]): Promise<void> {
    const ids = cargos.map((c) => c.id);
    await prisma.$transaction(async (tx) => {
      if (cargos.length > 0) {
        await tx.$executeRaw`
          INSERT INTO discord_roles (id, name, color_primary, position, managed, show_badge)
          SELECT id, name, color, position, managed, false
            FROM unnest(
              ${ids}::text[],
              ${cargos.map((c) => c.name)}::text[],
              ${cargos.map((c) => c.colorPrimary)}::int[],
              ${cargos.map((c) => c.position)}::int[],
              ${cargos.map((c) => c.managed)}::bool[]
            ) AS t(id, name, color, position, managed)
          ON CONFLICT (id) DO UPDATE
            SET name = EXCLUDED.name, color_primary = EXCLUDED.color_primary,
                position = EXCLUDED.position, managed = EXCLUDED.managed, updated_at = now()`;
      }
      await tx.$executeRaw`DELETE FROM discord_roles WHERE id <> ALL(${ids}::text[])`;
      await tx.$executeRaw`UPDATE sync_state SET last_roles_sync_at = now() WHERE id = 1`;
    });
  }

  private async conferirPerfil(
    prisma: PrismaService,
    perfilId: string,
    discordId: string,
  ): Promise<Desfecho> {
    const resultado = await this.consultar(discordId);
    if (resultado.tipo === 'falha') {
      this.logger.warn(`Conferência falhou: perfil=${perfilId} motivo=${resultado.motivo}`);
      if (interrompe(resultado.motivo)) return 'interrompe';
      await this.gravar(prisma, perfilId, resultado).catch(() => undefined);
      return 'falha';
    }
    try {
      await this.gravar(prisma, perfilId, resultado);
    } catch {
      // `@` tomado por outra gravação ao mesmo tempo: uma nova tentativa já enxerga o vencedor.
      try {
        await this.gravar(prisma, perfilId, resultado);
      } catch (error) {
        this.logger.error(
          `Gravação da conferência falhou: perfil=${perfilId} (${(error as Error).name})`,
        );
        return 'falha';
      }
    }
    return 'conferido';
  }

  private async consultar(discordId: string): Promise<ResultadoConferencia> {
    const membro = await this.discord.buscarMembro(discordId);
    if (membro.tipo !== 'fora') return membro;
    const usuario = await this.discord.buscarUsuario(discordId);
    return { tipo: 'fora', usuario: usuario === 'falha' ? null : usuario };
  }

  private gravar(
    prisma: PrismaService,
    perfilId: string,
    resultado: ResultadoConferencia,
  ): Promise<void> {
    return prisma.$transaction(
      async (tx: Prisma.TransactionClient) => {
        await tx.$queryRaw`SELECT id FROM profiles WHERE id = ${perfilId}::uuid FOR UPDATE`;
        const perfil = await tx.profile.findUniqueOrThrow({ where: { id: perfilId } });
        await persistirConferencia(tx, perfil, resultado, {
          ator: 'rotina',
          cargosMembro: this.env.DISCORD_MEMBER_ROLE_IDS,
        });
      },
      { timeout: 10_000 },
    );
  }
}

// 401/403 do bot: o problema não é de um perfil, é do bot; insistir só martela o Discord.
function interrompe(motivo: MotivoFalha): boolean {
  return motivo === 'token' || motivo === 'acesso';
}
