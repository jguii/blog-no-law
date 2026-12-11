import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { DiscordSyncService } from './discord-sync.service.js';

const UMA_HORA_MS = 3_600_000;
const ATRASO_NO_BOOT_MS = 60_000;
const LIMITE_MS = 24 * UMA_HORA_MS;

// Rotina diária (D-02): de hora em hora, e 60 s depois do boot (a Render dorme e acorda), confere
// todos os perfis se a última conferência geral tem mais de 24 h. Só é registrada com
// `DISCORD_SYNC_ENABLED` (testes e E2E rodam com `false`).
@Injectable()
export class DiscordSyncScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(DiscordSyncScheduler.name);
  private temporizador: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DiscordSyncService) private readonly sync: DiscordSyncService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  onApplicationBootstrap(): void {
    this.temporizador = setTimeout(() => {
      void this.talvezSincronizar();
    }, ATRASO_NO_BOOT_MS);
    this.temporizador.unref();
  }

  onModuleDestroy(): void {
    if (this.temporizador !== null) clearTimeout(this.temporizador);
  }

  @Interval('discord-sync', UMA_HORA_MS)
  async talvezSincronizar(): Promise<void> {
    if (this.prisma === undefined) return;
    try {
      const estado = await this.prisma.syncState.findUnique({ where: { id: 1 } });
      const ultima = estado?.lastFullSyncAt ?? null;
      if (ultima !== null && Date.now() - ultima.getTime() <= LIMITE_MS) return;
      await this.sync.sincronizarTudo('rotina');
    } catch (error) {
      // Nunca derruba o processo: a próxima hora tenta de novo.
      this.logger.error(`Rotina diária falhou (${(error as Error).name})`);
    }
  }
}
