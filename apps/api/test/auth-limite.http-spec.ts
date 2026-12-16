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
} from 'jose';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CurrentAuth, type AuthContext } from '../src/auth/decorators.js';
import { loadEnv } from '../src/config/env.js';

const SUPABASE_URL = 'http://127.0.0.1:54321';
const ISSUER = `${SUPABASE_URL}/auth/v1`;
const KID = 'limite-es256-key';
const LIMITE_FALHAS = 60;

@Controller('__auth-probe')
class AuthProbeController {
  @Get()
  quem(@CurrentAuth() auth: AuthContext): AuthContext {
    return auth;
  }
}

// WR-06: o AuthGuard recusa antes do limitador, então tráfego sem token válido nunca contava em
// balde algum. As recusas passam a contar por IP; quem tem token válido não é afetado.
describe('Limite por IP das recusas de autenticação (WR-06)', () => {
  let app: NestExpressApplication;
  let privateKey: CryptoKey;

  async function assinar(): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: KID })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(randomUUID())
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  }

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: KID, alg: 'ES256' };
    const env = loadEnv({ GIT_SHA: 'testsha0301', NODE_ENV: 'test', SUPABASE_URL });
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

  it('responde 429 depois de 60 recusas por minuto do mesmo IP, sem afetar quem tem token válido', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < LIMITE_FALHAS; i += 1) {
      const res = await request(server)
        .get('/__auth-probe')
        .set('Authorization', i % 2 === 0 ? 'Bearer lixo' : 'Basic abc');
      expect(res.status).toBe(401);
    }

    const semToken = await request(server).get('/__auth-probe');
    const comLixo = await request(server).get('/__auth-probe').set('Authorization', 'Bearer lixo');
    const valido = await request(server)
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${await assinar()}`);

    expect(semToken.status).toBe(429);
    expect(comLixo.status).toBe(429);
    expect(valido.status).toBe(200);
  });
});
