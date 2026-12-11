import {
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Papel } from '@blog/shared/auth';
import { PrismaService } from '../prisma/prisma.service.js';
import { IS_PUBLIC, type AuthContext } from './decorators.js';
import { PAPEIS_EXIGIDOS } from './papeis.decorator.js';

export type PerfilAutorizado = { id: string; role: Papel };

type RequestComPerfil = { auth?: AuthContext; perfil?: PerfilAutorizado };

// Segundo guard global (depois do AuthGuard): rota com @Papeis(...) só passa se o papel gravado no
// banco, lido agora, estiver na lista. Sem cache e sem olhar o token: um rebaixamento vale na
// requisição seguinte (SEC-01, D-13). Recusa sempre sem detalhe.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const alvos = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, alvos) === true) {
      return true;
    }
    const exigidos = this.reflector.getAllAndOverride<Papel[] | undefined>(PAPEIS_EXIGIDOS, alvos);
    if (exigidos === undefined) return true;

    if (this.prisma === undefined) throw new ServiceUnavailableException();
    const request = context.switchToHttp().getRequest<RequestComPerfil>();
    const sub = request.auth?.sub;
    if (sub === undefined) throw new ForbiddenException();

    const perfil = await this.prisma.profile.findUnique({
      where: { authUserId: sub },
      select: { id: true, role: true },
    });
    if (perfil === null || !(exigidos as string[]).includes(perfil.role)) {
      throw new ForbiddenException();
    }
    request.perfil = { id: perfil.id, role: perfil.role as Papel };
    return true;
  }
}
