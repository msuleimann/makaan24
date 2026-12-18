import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const FORBIDDEN_KEYS = /pass|token|secret|code|hash/i;

/** Writes security-relevant and administrative actions to the audit log. Never stores secrets. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);
  constructor(private readonly prisma: PrismaService) {}

  async log(entry: { actorId?: string | null; action: string; targetType?: string; targetId?: string; reason?: string; meta?: Record<string, unknown> }) {
    const meta = entry.meta
      ? Object.fromEntries(Object.entries(entry.meta).filter(([k]) => !FORBIDDEN_KEYS.test(k)))
      : undefined;
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          action: entry.action,
          targetType: entry.targetType,
          targetId: entry.targetId,
          reason: entry.reason?.slice(0, 1000),
          meta: meta as Prisma.InputJsonValue | undefined,
        },
      });
    } catch (err) {
      this.logger.error(`Audit log write failed for ${entry.action}: ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [AuditService], exports: [AuditService] })
export class AuditModule {}
