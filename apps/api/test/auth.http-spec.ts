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
  quem(@CurrentAuth() auth: AuthContext): AuthContext {
    return auth;
  }
}

// Corpo de toda recusa: o padrão do Nest, igual para qualquer causa (sem código do jose).
const CORPO_401 = { message: 'Unauthorized', statusCode: 401 };

const SEGUNDOS = (offset: number): number => Math.floor(Date.now() / 1000) + offset;

const base64url = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

describe('Guard global de JWT do Supabase (SEC-01)', () => {
  let app: NestExpressApplication;
  let privateKey: CryptoKey;
  let outraChave: CryptoKey;

  type Opcoes = {
    sub?: string;
    kid?: string;
    iss?: string;
    aud?: string;
    exp?: number;
    nbf?: number;
    chave?: CryptoKey;
  };

  // Assina um JWT ES256 com a chave gerada neste processo (nenhuma chave no repositório).
  async function assinar(claims: JWTPayload = {}, opcoes: Opcoes = {}): Promise<string> {
    const jwt = new SignJWT(claims)
      .setProtectedHeader({ alg: 'ES256', kid: opcoes.kid ?? KID })
      .setIssuer(opcoes.iss ?? ISSUER)
      .setAudience(opcoes.aud ?? 'authenticated')
      .setSubject(opcoes.sub ?? randomUUID())
      .setIssuedAt()
      .setExpirationTime(opcoes.exp ?? '5m');
    if (opcoes.nbf !== undefined) {
      jwt.setNotBefore(opcoes.nbf);
    }
    return jwt.sign(opcoes.chave ?? privateKey);
  }

  // HS256 com um segredo qualquer: o ataque clássico de confusão de algoritmo.
  async function assinarHs256(): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256', kid: KID })
      .setIssuer(ISSUER)
      .setAudience('authenticated')
      .setSubject(randomUUID())
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('segredo-legado-compartilhado-com-32-bytes-ou-mais'));
  }

  // `alg: none` montado à mão: cabeçalho e payload verdadeiros, assinatura vazia.
  function tokenSemAssinatura(): string {
    const header = base64url({ alg: 'none', typ: 'JWT' });
    const payload = base64url({
      iss: ISSUER,
      aud: 'authenticated',
      sub: randomUUID(),
      exp: SEGUNDOS(300),
    });
    return `${header}.${payload}.`;
  }

  beforeAll(async () => {
    const pair = await generateKeyPair('ES256', { extractable: true });
    privateKey = pair.privateKey;
    outraChave = (await generateKeyPair('ES256')).privateKey;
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
    expect(res.body).toMatchObject({ sub });
  });

  it('responde 401 com o corpo padrão do Nest quando falta o cabeçalho Authorization', async () => {
    const res = await request(app.getHttpServer()).get('/__auth-probe');

    expect(res.status).toBe(401);
    expect(res.body).toEqual(CORPO_401);
  });

  describe('matriz negativa: toda recusa tem o mesmo 401, sem detalhe (T-03-55)', () => {
    const casos: ReadonlyArray<{ nome: string; cabecalho: () => Promise<string> | string }> = [
      {
        nome: 'exp no passado',
        cabecalho: async () => `Bearer ${await assinar({}, { exp: SEGUNDOS(-60) })}`,
      },
      {
        nome: 'nbf no futuro',
        cabecalho: async () => `Bearer ${await assinar({}, { nbf: SEGUNDOS(3600) })}`,
      },
      {
        nome: 'iss de outro projeto',
        cabecalho: async () =>
          `Bearer ${await assinar({}, { iss: 'https://outro.supabase.co/auth/v1' })}`,
      },
      {
        nome: 'aud anon',
        cabecalho: async () => `Bearer ${await assinar({}, { aud: 'anon' })}`,
      },
      {
        nome: 'alg none sem assinatura',
        cabecalho: () => `Bearer ${tokenSemAssinatura()}`,
      },
      {
        nome: 'HS256 assinado com um segredo',
        cabecalho: async () => `Bearer ${await assinarHs256()}`,
      },
      {
        nome: 'ES256 de outra chave com o kid da chave verdadeira copiado',
        cabecalho: async () => `Bearer ${await assinar({}, { chave: outraChave })}`,
      },
      {
        nome: 'kid desconhecido',
        cabecalho: async () => `Bearer ${await assinar({}, { kid: 'chave-que-nao-existe' })}`,
      },
      {
        nome: 'kid malformado',
        cabecalho: async () => `Bearer ${await assinar({}, { kid: '../../etc/passwd\u0000' })}`,
      },
      {
        nome: 'texto que não é JWT',
        cabecalho: () => 'Bearer isto-nao-e-um-jwt',
      },
      {
        nome: 'esquema Basic',
        cabecalho: () => 'Basic dXN1YXJpbzpzZW5oYQ==',
      },
      {
        nome: 'Bearer vazio',
        cabecalho: () => 'Bearer ',
      },
    ];

    it.each(casos)('recusa $nome com 401 e o corpo padrão', async ({ cabecalho }) => {
      const res = await request(app.getHttpServer())
        .get('/__auth-probe')
        .set('Authorization', await cabecalho());

      expect(res.status).toBe(401);
      expect(res.body).toEqual(CORPO_401);
      expect(res.text).not.toMatch(/jose|JWS|JWT|signature|expired|claim/i);
    });
  });

  it('não deixa o papel do token virar poder: o AuthContext só tem sub, sessionId e token (T-03-57)', async () => {
    const sub = randomUUID();
    const sessionId = randomUUID();
    const token = await assinar(
      { role: 'service_role', app_metadata: { role: 'admin' }, session_id: sessionId },
      { sub },
    );

    const res = await request(app.getHttpServer())
      .get('/__auth-probe')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sub, sessionId, token });
  });

  it('falha fechada sem SUPABASE_URL e sem resolver: token bem formado recebe 401 e o público segue', async () => {
    const env = loadEnv({ GIT_SHA: 'testsha0317', NODE_ENV: 'test' });
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(env)],
      controllers: [AuthProbeController],
    }).compile();
    const semConfig = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(semConfig, env);
    await semConfig.init();
    try {
      const token = await assinar();

      const protegida = await request(semConfig.getHttpServer())
        .get('/__auth-probe')
        .set('Authorization', `Bearer ${token}`);
      const publica = await request(semConfig.getHttpServer()).get('/health/live');

      expect(protegida.status).toBe(401);
      expect(protegida.body).toEqual(CORPO_401);
      expect(publica.status).toBe(200);
    } finally {
      await semConfig.close();
    }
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
