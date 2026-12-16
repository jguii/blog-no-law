import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';

// Token de injeção do resolver de chaves: produção usa o JWKS remoto, os testes uma chave local.
export const JWT_KEY_RESOLVER = Symbol('JWT_KEY_RESOLVER');

// `iss` dos tokens do Supabase Auth.
export function supabaseIssuer(url: string): string {
  return `${url}/auth/v1`;
}

// JWKS do Supabase com cache de 10 min e cooldown de 30 s entre buscas (uma rotação de chave
// vale em até ~10 min).
export function remoteResolver(url: string): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(`${url}/auth/v1/.well-known/jwks.json`), {
    cooldownDuration: 30_000,
    cacheMaxAge: 600_000,
    timeoutDuration: 5_000,
  });
}

// Códigos do jose que indicam falha de infraestrutura ao buscar as chaves (timeout, resposta que não
// é 200 ou que não é JSON, JWKS malformado), e não um token inválido.
const CODIGOS_DE_INFRA = new Set<string>([
  errors.JWKSTimeout.code,
  errors.JWKSInvalid.code,
  errors.JOSEError.code,
]);

// Distingue "o token é inválido" (401) de "não consegui buscar a chave" (503). Só erro do jose que
// descreve o token conta como token inválido; qualquer outra coisa (timeout, rede, `TypeError` do
// fetch, JWKS fora do ar) é indisponibilidade do Supabase.
export function falhaDeInfraDoJwks(error: unknown): boolean {
  if (!(error instanceof errors.JOSEError)) return true;
  return CODIGOS_DE_INFRA.has(error.code);
}

export type VerifiedJwt = { sub: string; sessionId: string | undefined };

// Só ES256 (fecha `none` e HS256 com o segredo legado), com issuer e audience exatos. Devolve
// apenas `sub` e `session_id`: nenhum outro claim (nem `role`, nem `app_metadata`) é lido.
export async function verifySupabaseJwt(
  token: string,
  resolver: JWTVerifyGetKey,
  issuer: string,
): Promise<VerifiedJwt> {
  const { payload } = await jwtVerify(token, resolver, {
    issuer,
    audience: 'authenticated',
    algorithms: ['ES256'],
  });
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new errors.JWTInvalid('sub ausente');
  }
  const sessionId = payload['session_id'];
  return { sub: payload.sub, sessionId: typeof sessionId === 'string' ? sessionId : undefined };
}
