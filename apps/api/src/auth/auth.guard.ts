import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { JWTVerifyGetKey } from 'jose';
import { APP_ENV, type AppEnv } from '../config/env.js';
import { IS_PUBLIC, type AuthContext } from './decorators.js';
import {
  falhaDeInfraDoJwks,
  JWT_KEY_RESOLVER,
  supabaseIssuer,
  verifySupabaseJwt,
} from './jwt-verifier.js';

const BEARER_PATTERN = /^Bearer (\S+)$/;

type AuthedRequest = { headers: Record<string, string | string[] | undefined>; auth?: AuthContext };

// Guard global (APP_GUARD): toda rota sem @Public() exige `Authorization: Bearer <jwt>` verificado
// contra o JWKS do Supabase. Falha fechado: sem resolver ou sem SUPABASE_URL, nada passa. O 401
// é sempre o corpo padrão do Nest, sem motivo e sem registrar o token.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JWT_KEY_RESOLVER) private readonly resolver: JWTVerifyGetKey | null,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic === true) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const header = request.headers['authorization'];
    const token = typeof header === 'string' ? BEARER_PATTERN.exec(header)?.[1] : undefined;
    if (this.resolver === null || this.env.SUPABASE_URL === undefined || token === undefined) {
      throw new UnauthorizedException();
    }

    try {
      const { sub, sessionId } = await verifySupabaseJwt(
        token,
        this.resolver,
        supabaseIssuer(this.env.SUPABASE_URL),
      );
      request.auth = { sub, sessionId, token };
    } catch (error) {
      // 503 (e não 401) quando o JWKS do Supabase não respondeu: o BFF trata 401 como sessão
      // inválida e apagaria o cookie de quem só pegou uma oscilação passageira.
      if (falhaDeInfraDoJwks(error)) throw new ServiceUnavailableException();
      throw new UnauthorizedException();
    }
    return true;
  }
}
