import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  mudarPapelBodySchema,
  pessoasQuerySchema,
  pessoasResponseSchema,
  resultadoMudancaSchema,
  type MudarPapelBody,
  type PessoasQuery,
  type PessoasResponse,
  type ResultadoMudanca,
} from '@blog/shared/papeis';
import { Papeis } from '../auth/papeis.decorator.js';
import type { PerfilAutorizado } from '../auth/roles.guard.js';
import { PapeisService } from './papeis.service.js';

type RequestAdmin = { perfil?: PerfilAutorizado };

// Painel de papéis: só admin (D-13), com o papel lido do banco pelo RolesGuard.
@Papeis('admin')
@Controller('admin')
export class AdminPessoasController {
  constructor(@Inject(PapeisService) private readonly papeis: PapeisService) {}

  @Get('pessoas')
  async listar(@Query({ schema: pessoasQuerySchema }) _q: PessoasQuery): Promise<PessoasResponse> {
    return pessoasResponseSchema.parse(await this.papeis.listarPessoas());
  }

  @Post('pessoas/:id/papel')
  @HttpCode(200)
  async mudarPapel(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestAdmin,
    // Corpo validado pelo schema compartilhado; 'membro' nunca é papel (D-05).
    @Body({ schema: mudarPapelBodySchema }) body: MudarPapelBody,
  ): Promise<ResultadoMudanca> {
    const ator = req.perfil as PerfilAutorizado;
    return resultadoMudancaSchema.parse(await this.papeis.mudarPapel(ator.id, id, body.papel));
  }
}
