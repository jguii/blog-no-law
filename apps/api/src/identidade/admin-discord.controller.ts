import { Body, Controller, Get, HttpCode, Inject, Post, Put } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  insigniasResponseSchema,
  resultadoSincronizacaoSchema,
  salvarInsigniasBodySchema,
  sincronizacaoSchema,
  type InsigniasResponse,
  type ResultadoSincronizacao,
  type SalvarInsigniasBody,
  type Sincronizacao,
} from '@blog/shared/insignias';
import { Papeis } from '../auth/papeis.decorator.js';
import { DiscordSyncService } from '../discord/discord-sync.service.js';

// Sincronização com o Discord: só admin. Insígnias (03-21): a escolha de quais cargos aparecem nos perfis.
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

  @Get('insignias')
  async insignias(): Promise<InsigniasResponse> {
    return insigniasResponseSchema.parse(await this.sync.listarInsignias());
  }

  @Put('insignias')
  @Throttle({ padrao: { limit: 30, ttl: 60_000 } })
  async salvarInsignias(
    @Body({ schema: salvarInsigniasBodySchema }) body: SalvarInsigniasBody,
  ): Promise<InsigniasResponse> {
    return insigniasResponseSchema.parse(await this.sync.salvarInsignias(body.visiveis));
  }
}
