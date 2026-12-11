import { Controller, Get, Inject, Param } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { respostaMembroSchema, type RespostaMembro } from '@blog/shared/membros';
import { Public } from '../auth/decorators.js';
import { MembrosService } from './membros.service.js';

// Público e sem limite por IP: todas as chamadas vêm do servidor da Vercel (um limite por IP puniria
// todo mundo junto) e a rota só lê o banco.
@Public()
@SkipThrottle({ padrao: true })
@Controller('membros')
export class MembrosController {
  constructor(@Inject(MembrosService) private readonly membros: MembrosService) {}

  @Get(':handle')
  async perfil(@Param('handle') handle: string): Promise<RespostaMembro> {
    return respostaMembroSchema.parse(await this.membros.buscar(handle));
  }
}
