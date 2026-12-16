import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { loadEnv } from '../src/config/env.js';

// WR-01: a rota pública do perfil consulta o banco e a API é alcançável direto na internet, então
// ela precisa de um limite por IP (generoso: o BFF da Vercel concentra as chamadas legítimas).
const LIMITE_MEMBROS = 300;

describe('Limite de taxa das rotas públicas (WR-01)', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const env = loadEnv({ GIT_SHA: 'testsha0301', NODE_ENV: 'test' });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env)],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app, env);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /membros/:handle responde 429 depois de 300 chamadas por minuto do mesmo IP', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < LIMITE_MEMBROS; i += 1) {
      const res = await request(server).get('/membros/zeca');
      expect(res.status).not.toBe(429);
    }

    const excedida = await request(server).get('/membros/zeca');

    expect(excedida.status).toBe(429);
  });

  it('GET /health/live continua isento do limite', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < LIMITE_MEMBROS + 5; i += 1) {
      const res = await request(server).get('/health/live');
      expect(res.status).toBe(200);
    }
  });
});
