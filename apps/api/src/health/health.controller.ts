import { Controller, Get, Inject } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthCheck, HealthCheckService, type HealthCheckResult } from '@nestjs/terminus';
import { Public } from '../auth/decorators.js';
import { DatabaseHealthIndicator } from './database.indicator.js';

// Duas camadas de health:
// - `live`: processo vivo, nenhuma dependência. É o que a Render checa; se dependesse do banco,
//   uma oscilação do Supabase causaria loop de restart (a Render reinicia após 60 s de falha).
// - `ready` (e `/health`, alias): lê o banco de verdade. É o que o monitor de uptime dispara.
@Public()
// SkipThrottle sem argumento só pularia o throttler 'default'; o nosso se chama 'padrao'.
@SkipThrottle({ padrao: true })
@Controller('health')
export class HealthController {
  constructor(
    @Inject(HealthCheckService) private readonly health: HealthCheckService,
    @Inject(DatabaseHealthIndicator) private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  ready(): Promise<HealthCheckResult> {
    return this.checkDatabase();
  }

  @Get()
  @HealthCheck()
  overall(): Promise<HealthCheckResult> {
    return this.checkDatabase();
  }

  private checkDatabase(): Promise<HealthCheckResult> {
    return this.health.check([() => this.database.isHealthy()]);
  }
}
