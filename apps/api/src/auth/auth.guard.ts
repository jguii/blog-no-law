import {
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  InjectThrottlerStorage,
  ThrottlerException,
  type ThrottlerStorage,
} from '@nestjs/throttler';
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

type AuthedRequest = {
  headers: Record<string, string | string[] | undefined>;
  auth?: AuthContext;
  ip?: string;
};

// Recusas de autenticação por IP (WR-06): este guard roda antes do limitador por `sub`, então sem
// token válido o tráfego nunca contava em balde algum. Só as recusas contam (quem tem token válido
// não é afetado) e o balde é por IP: ali ainda não existe `sub`.
const RECUSAS_POR_MINUTO = 60;
const JANELA_RECUSAS_MS = 60_000;

// Guard global (APP_GUARD): toda rota sem @Public() exige `Authorization: Bearer <jwt>` verificado
// contra o JWKS do Supabase. Falha fechado: sem resolver ou sem SUPABASE_URL, nada passa. O 401
// é sempre o corpo padrão do Nest, sem motivo e sem registrar o token.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JWT_KEY_RESOLVER) private readonly resolver: JWTVerifyGetKey | null,
    @Inject(APP_ENV) private readonly env: AppEnv,
    @InjectThrottlerStorage() private readonly storage: ThrottlerStorage,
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
      throw await this.recusar(request);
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
      throw await this.recusar(request);
    }
    return true;
  }

  // Conta a recusa no balde do IP e devolve a exceção a lançar: 401 até o teto, 429 depois dele.
  private async recusar(request: AuthedRequest): Promise<Error> {
    const { isBlocked } = await this.storage.increment(
      `auth-recusa:${request.ip ?? 'desconhecido'}`,
      JANELA_RECUSAS_MS,
      RECUSAS_POR_MINUTO,
      JANELA_RECUSAS_MS,
      'auth-recusa',
    );
    return isBlocked ? new ThrottlerException() : new UnauthorizedException();
  }
}
