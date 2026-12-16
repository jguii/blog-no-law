import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

type RequestComSessao = { auth?: { sub?: string }; ip?: string };

// Limite de taxa por pessoa (SEC-01): todas as chamadas autenticadas chegam da Vercel, então contar
// por IP faria um usuário barulhento travar todo mundo. Com sessão, o balde é o `sub`; sem sessão
// (rota pública que não pula o limitador), cai no `req.ip`, que respeita o `trust proxy` numérico
// de `app.setup.ts` e não confia em `X-Forwarded-For` arbitrário.
@Injectable()
export class SubThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(req: Record<string, unknown>): Promise<string> {
    const { auth, ip } = req as RequestComSessao;
    return Promise.resolve(
      auth?.sub === undefined ? `ip:${ip ?? 'desconhecido'}` : `sub:${auth.sub}`,
    );
  }
}
