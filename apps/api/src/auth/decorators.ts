import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

// Metadado lido pelo AuthGuard: rota ou controller com ele passa sem JWT.
export const IS_PUBLIC = 'auth:is-public';

// Libera uma rota (ou um controller inteiro) do guard global. O padrão da API é exigir JWT.
export const Public = (): ClassDecorator & MethodDecorator => SetMetadata(IS_PUBLIC, true);

// O que o guard sabe do chamador. `token` é o Bearer recebido: a API o repassa ao /auth/v1/user.
export type AuthContext = { sub: string; sessionId?: string; token: string };

// Injeta o AuthContext gravado pelo AuthGuard em `request.auth`.
export const CurrentAuth = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<{ auth?: AuthContext }>();
  return request.auth;
});
