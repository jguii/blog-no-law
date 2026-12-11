import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Writable } from 'node:stream';
import { Module, type DynamicModule, type Provider } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { SentryGlobalFilter, SentryModule } from '@sentry/nestjs/setup';
import { TerminusModule } from '@nestjs/terminus';
import { ThrottlerModule } from '@nestjs/throttler';
import type { JWTVerifyGetKey } from 'jose';
import { LoggerModule } from 'nestjs-pino';
import { AuthGuard } from './auth/auth.guard.js';
import { JWT_KEY_RESOLVER, remoteResolver } from './auth/jwt-verifier.js';
import { RolesGuard } from './auth/roles.guard.js';
import { SubThrottlerGuard } from './auth/sub-throttler.guard.js';
import { APP_ENV, type AppEnv } from './config/env.js';
import { DebugController } from './debug/debug.controller.js';
import { DISCORD_CLIENT, DiscordRestClient } from './discord/discord.client.js';
import { DiscordSyncScheduler } from './discord/discord-sync.scheduler.js';
import { DiscordSyncService } from './discord/discord-sync.service.js';
import { DatabaseHealthIndicator } from './health/database.indicator.js';
import { HealthController } from './health/health.controller.js';
import { AdminDiscordController } from './identidade/admin-discord.controller.js';
import { AdminPessoasController } from './identidade/admin-pessoas.controller.js';
import { MeController } from './identidade/me.controller.js';
import { MembrosController } from './identidade/membros.controller.js';
import { MembrosService } from './identidade/membros.service.js';
import { PapeisService } from './identidade/papeis.service.js';
import { SessaoService } from './identidade/sessao.service.js';
import { PrismaDatabaseProbe } from './prisma/prisma-database.probe.js';
import { PrismaService } from './prisma/prisma.service.js';
import { SUPABASE_AUTH_CLIENT, SupabaseAuthHttpClient } from './supabase/supabase-auth.client.js';
import { StatusController } from './status/status.controller.js';
import {
  DATABASE_PROBE,
  StatusService,
  UnconfiguredDatabaseProbe,
} from './status/status.service.js';

export type AppModuleOptions = {
  // Só para testes: para onde o pino escreve (o padrão é o stdout).
  logDestination?: Writable;
  // Só para testes: troca o JWKS remoto do Supabase por um JWKS local (chave gerada no teste).
  keyResolver?: JWTVerifyGetKey;
};

// Aceita só ids curtos e sem espaço: o valor vai para o log e para um header de resposta.
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

// Segredos que nunca podem aparecer em log (T-01-14).
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'res.headers["set-cookie"]',
  '*.token',
  '*.password',
  '*.secret',
  '*.connectionString',
  // Tokens da sessão do Supabase: o código nunca loga esses objetos, a redação é defesa extra.
  '*.access_token',
  '*.refresh_token',
  '*.provider_token',
];

function resolveRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers['x-request-id'];
  const id =
    typeof incoming === 'string' && REQUEST_ID_PATTERN.test(incoming) ? incoming : randomUUID();
  res.setHeader('x-request-id', id);
  return id;
}

@Module({})
export class AppModule {
  static forRoot(env: AppEnv, options: AppModuleOptions = {}): DynamicModule {
    // Com DATABASE_URL, o banco real (como `app_api`); sem ela, o probe 'down' permanente.
    const databaseProviders: Provider[] =
      env.DATABASE_URL === undefined
        ? [{ provide: DATABASE_PROBE, useClass: UnconfiguredDatabaseProbe }]
        : [PrismaService, { provide: DATABASE_PROBE, useClass: PrismaDatabaseProbe }];

    // JSON também em dev (sem pino-pretty); `clientIp` já respeita o `trust proxy`.
    const pinoOptions = {
      level: env.LOG_LEVEL,
      genReqId: resolveRequestId,
      customProps: (req: IncomingMessage) => ({
        clientIp: (req as IncomingMessage & { ip?: string }).ip,
      }),
      // O monitor de uptime bate em /health/live a cada poucos minutos: só ruído.
      autoLogging: { ignore: (req: IncomingMessage) => req.url?.split('?')[0] === '/health/live' },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
    };

    return {
      module: AppModule,
      imports: [
        SentryModule.forRoot(),
        // A rotina diária só existe com DISCORD_SYNC_ENABLED (D-02); testes e E2E ficam sem ela.
        ...(env.DISCORD_SYNC_ENABLED && env.DATABASE_URL !== undefined
          ? [ScheduleModule.forRoot()]
          : []),
        TerminusModule,
        // Armazenamento em memória: a API roda em um container só (CLAUDE.md).
        ThrottlerModule.forRoot({ throttlers: [{ name: 'padrao', ttl: 60_000, limit: 120 }] }),
        LoggerModule.forRoot({
          pinoHttp:
            options.logDestination === undefined
              ? pinoOptions
              : [pinoOptions, options.logDestination],
        }),
      ],
      controllers: [
        StatusController,
        HealthController,
        DebugController,
        MeController,
        MembrosController,
        AdminPessoasController,
        AdminDiscordController,
      ],
      providers: [
        { provide: APP_ENV, useValue: env },
        {
          provide: JWT_KEY_RESOLVER,
          useValue:
            options.keyResolver ??
            (env.SUPABASE_URL === undefined ? null : remoteResolver(env.SUPABASE_URL)),
        },
        // Primeiro guard global: tudo que não é @Public() exige JWT (SEC-01). Os próximos
        // guards (papéis, throttle por sub) entram depois deste.
        { provide: APP_GUARD, useClass: AuthGuard },
        // Limite por `sub` (anônimo por IP), depois do AuthGuard para já enxergar `request.auth`.
        { provide: APP_GUARD, useClass: SubThrottlerGuard },
        // Papel lido do banco por requisição (SEC-01).
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: APP_FILTER, useClass: SentryGlobalFilter },
        StatusService,
        SessaoService,
        MembrosService,
        PapeisService,
        DiscordSyncService,
        ...(env.DISCORD_SYNC_ENABLED && env.DATABASE_URL !== undefined
          ? [DiscordSyncScheduler]
          : []),
        { provide: SUPABASE_AUTH_CLIENT, useClass: SupabaseAuthHttpClient },
        { provide: DISCORD_CLIENT, useClass: DiscordRestClient },
        DatabaseHealthIndicator,
        ...databaseProviders,
      ],
    };
  }
}
