import { Controller, Get, Inject, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { respostaMembroSchema, type RespostaMembro } from '@blog/shared/membros';
import { Public } from '../auth/decorators.js';
import { MembrosService } from './membros.service.js';

// Público, mas a API é alcançável direto na internet e cada chamada faz de 1 a 3 consultas ao banco.
// Por isso tem balde por IP (o `SubThrottlerGuard` cai no `req.ip` sem sessão), mais generoso que o
// padrão porque o BFF da Vercel concentra as chamadas legítimas em poucos IPs.
@Public()
@Throttle({ padrao: { limit: 300, ttl: 60_000 } })
@Controller('membros')
export class MembrosController {
  constructor(@Inject(MembrosService) private readonly membros: MembrosService) {}

  @Get(':handle')
  async perfil(@Param('handle') handle: string): Promise<RespostaMembro> {
    return respostaMembroSchema.parse(await this.membros.buscar(handle));
  }
}
