import { randomUUID } from 'node:crypto';
import { Controller, Get } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWK,
  type JWTPayload,
} from 'jose';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CurrentAuth, type AuthContext } from '../src/auth/decorators.js';
import { loadEnv } from '../src/config/env.js';

const SUPABASE_URL = 'http://127.0.0.1:54321';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const KID = 'tracer-es256-key';

// Rota só dos testes e sem @Public(): prova que o guard global protege o que nasce sem marca.
@Controller('__auth-probe')
class AuthProbeController {
  @Get()
  quem(@CurrentAuth() auth: AuthContext): { sub: string } {
    return { sub: auth.sub };
  }
}

describe('Guard global de JWT do Supabase (SEC-01)', () => {
  let app: NestExpressApplication;
  let privateKey: CryptoKey;

  // Assina um JWT ES256 com a chave gerada neste processo (nenhuma chave no repositório).
  async function assinar(claims: JWTPayload = {}, opcoes: { sub?: string } = {}): Promise<string> {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(opcoes.sub ?? randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };

    const env = loadEnv({
      GIT_SHA: 'testsha0301',
      NODE_ENV: 'test',
      SUPABASE_URL,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env, { keyResolver: createLocalJWKSet({ keys: [publicJwk] }) })],
      controllers: [AuthProbeController],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('deixa passar um JWT ES256 válido e entrega o sub do token à rota protegida', async () => {
    const sub = randomUUID();
    const token = await assinar({}, { sub });

    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sub });
  });

  it('responde 401 com o corpo padrão do Nest quando falta o cabeçalho Authorization', async () => {
    const res = await request(app.getHttpServer()).get('/__auth-probe');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Unauthorized', statusCode: 401 });
  });

  it('mantém /status público: responde 200 sem token', async () => {
    const res = await request(app.getHttpServer()).get('/status');

    expect(res.status).toBe(200);
  });

  it('mantém /health/live público: responde 200 sem token', async () => {
    const res = await request(app.getHttpServer()).get('/health/live');

    expect(res.status).toBe(200);
  });
});
