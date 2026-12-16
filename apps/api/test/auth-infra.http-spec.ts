import { randomUUID } from 'node:crypto';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  createLocalJWKSet,
  errors,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWK,
  type JWTVerifyGetKey,
} from 'jose';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CurrentAuth, type AuthContext } from '../src/auth/decorators.js';
import { loadEnv } from '../src/config/env.js';

const SUPABASE_URL = 'http://127.0.0.1:54321';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const KID = 'infra-es256-key';

@Controller('__auth-probe')
class AuthProbeController {
  @Get()
  quem(@CurrentAuth() auth: AuthContext): AuthContext {
    return auth;
  }
}

// WR-03: falha de infraestrutura do JWKS (Supabase fora do ar, timeout, rede) não é token inválido.
// O BFF trata 401 como "sessão inválida" e apaga o cookie, então uma oscilação passageira não pode
// deslogar todo mundo: tem que ser 503. Token realmente inválido continua 401.
describe('Guard de JWT: falha do JWKS é 503, token inválido é 401 (WR-03)', () => {
  let app: NestExpressApplication;
  let privateKey: CryptoKey;
  let falhaDoJwks: unknown;

  async function assinar(opcoes: { sub?: string | null } = {}): Promise<string> {
    const jwt = new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setIssuedAt()
      .setExpirationTime('5m');
    if (opcoes.sub !== null) jwt.setSubject(opcoes.sub ?? randomUUID());
    return jwt.sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };
    const local = createLocalJWKSet({ keys: [publicJwk] });
    const resolver: JWTVerifyGetKey = (cabecalho, token) => {
      if (falhaDoJwks !== undefined) return Promise.reject(falhaDoJwks);
      return local(cabecalho, token);
    };

    const env = loadEnv({ GIT_SHA: 'testsha0301', NODE_ENV: 'test', SUPABASE_URL });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: resolver })],
      controllers: [AuthProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  });

  beforeEach(() => {
    falhaDoJwks = undefined;
  });

  afterAll(async () => {
    await app.close();
  });

  const falhas: ReadonlyArray<{ nome: string; erro: () => unknown }> = [
    { nome: 'timeout ao buscar o JWKS', erro: () => new errors.JWKSTimeout() },
    { nome: 'erro de rede (fetch failed)', erro: () => new TypeError('fetch failed') },
    {
      nome: 'Supabase respondeu algo que não é 200 OK',
      erro: () => new errors.JOSEError('Expected 200 OK from the JSON Web Key Set HTTP response'),
    },
    { nome: 'JWKS malformado', erro: () => new errors.JWKSInvalid('malformado') },
  ];

  it.each(falhas)('responde 503 quando há $nome', async ({ erro }) => {
    falhaDoJwks = erro();

    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${await assinar()}`);

    expect(res.status).toBe(503);
  });

  it('continua respondendo 401 quando o jose recusa o token (sem chave correspondente)', async () => {
    falhaDoJwks = new errors.JWKSNoMatchingKey();

    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${await assinar()}`);

    expect(res.status).toBe(401);
  });

  it('responde 401 (e não 503) para um token assinado e válido, mas sem sub', async () => {
    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${await assinar({ sub: null })}`);

    expect(res.status).toBe(401);
  });

  it('deixa passar um token válido quando o JWKS está saudável', async () => {
    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${await assinar()}`);

    expect(res.status).toBe(200);
  });
});
