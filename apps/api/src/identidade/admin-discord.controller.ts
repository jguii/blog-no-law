import { Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  resultadoSincronizacaoSchema,
  sincronizacaoSchema,
  type ResultadoSincronizacao,
  type Sincronizacao,
} from '@blog/shared/insignias';
import { Papeis } from '../auth/papeis.decorator.js';
import { DiscordSyncService } from '../discord/discord-sync.service.js';

// Sincronização com o Discord: só admin. O 03-21 acrescenta as rotas de insígnias aqui.
@Papeis('admin')
@Controller('admin')
export class AdminDiscordController {
  constructor(@Inject(DiscordSyncService) private readonly sync: DiscordSyncService) {}

  @Get('sincronizacao')
  async estado(): Promise<Sincronizacao> {
    return sincronizacaoSchema.parse(await this.sync.estado());
  }

  @Post('ressincronizar')
  @HttpCode(200)
  @Throttle({ padrao: { limit: 10, ttl: 60_000 } })
  async ressincronizar(): Promise<ResultadoSincronizacao> {
    const resultado = await this.sync.sincronizarTudo('admin');
    // Para a origem `admin` o serviço nunca devolve `null` (responde 409 antes).
    return resultadoSincronizacaoSchema.parse(resultado);
  }
}
