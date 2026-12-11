import { Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  meResponseSchema,
  sessaoResponseSchema,
  type MeResponse,
  type SessaoResponse,
} from '@blog/shared/auth';
import { CurrentAuth, type AuthContext } from '../auth/decorators.js';
import { SessaoService } from './sessao.service.js';

@Controller('me')
export class MeController {
  constructor(@Inject(SessaoService) private readonly sessao: SessaoService) {}

  // O Next chama no login com o JWT da pessoa: confere o cargo, cria ou atualiza o perfil.
  @Post('sessao')
  @Throttle({ padrao: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  async criarSessao(@CurrentAuth() auth: AuthContext): Promise<SessaoResponse> {
    return sessaoResponseSchema.parse(await this.sessao.conferirSessao(auth));
  }

  // Lê o estado do banco a cada requisição: o papel nunca vem do token.
  @Get()
  async me(@CurrentAuth() auth: AuthContext): Promise<MeResponse> {
    return meResponseSchema.parse(await this.sessao.lerMe(auth.sub));
  }
}
