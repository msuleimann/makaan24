import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { access, constants } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PrismaService } from './prisma/prisma.service';

const VERSION = '1.2.0';

@ApiTags('App')
@SkipThrottle()
@Controller()
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'API info' })
  getInfo() {
    return { name: 'Makaan24 API', version: VERSION };
  }

  /** Liveness: the process answers. No dependencies, so orchestrators do not restart on DB hiccups. */
  @Get('health/live')
  @ApiOperation({ summary: 'Liveness probe' })
  live() {
    return { status: 'ok' };
  }

  /** Readiness: database reachable, all migrations applied, upload directory writable. */
  @Get(['health', 'health/ready'])
  @ApiOperation({ summary: 'Readiness probe (database, migrations, storage)' })
  async ready() {
    const checks: Record<string, 'up' | 'down'> = { database: 'down', migrations: 'down', storage: 'down' };
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = 'up';
      const pending = await this.prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM "_prisma_migrations" WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL`;
      checks.migrations = Number(pending[0]?.n ?? 0) === 0 ? 'up' : 'down';
    } catch {
      /* reported below */
    }
    try {
      await access(resolve(process.env.UPLOAD_DIR || 'uploads'), constants.W_OK);
      checks.storage = 'up';
    } catch {
      /* reported below */
    }
    const ok = Object.values(checks).every((v) => v === 'up');
    if (!ok) throw new ServiceUnavailableException({ status: 'error', ...checks });
    return { status: 'ok', version: VERSION, ...checks, timestamp: new Date().toISOString() };
  }
}
