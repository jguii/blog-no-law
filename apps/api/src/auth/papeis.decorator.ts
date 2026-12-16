import { SetMetadata } from '@nestjs/common';
import type { Papel } from '@blog/shared/auth';

// Metadado lido pelo RolesGuard: papéis que podem chamar a rota ou o controller.
export const PAPEIS_EXIGIDOS = 'auth:papeis-exigidos';

// Exige um dos papéis, lido do banco a cada requisição (D-13). O papel do token nunca conta.
export const Papeis = (...papeis: Papel[]): ClassDecorator & MethodDecorator =>
  SetMetadata(PAPEIS_EXIGIDOS, papeis);
