import { BadRequestException, Body, Controller, ForbiddenException, Headers, HttpCode, Injectable, Logger, Module, NotFoundException, Param, ParseUUIDPipe, Post, RawBodyRequest, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { IsIn, IsUUID } from 'class-validator';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { AdminOnly, Auth } from '../auth/guards/roles.guard';
import { hmac, safeEqual } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

/** Products are fixed server-side; prices are gross amounts in cents (incl. VAT) for display under PAngV. */
const PRODUCTS = { FEATURED_7D: { amountCents: 990, days: 7 }, FEATURED_30D: { amountCents: 2990, days: 30 } } as const;
type Product = keyof typeof PRODUCTS;

class CheckoutDto {
  @IsUUID() propertyId: string;
  @IsIn(Object.keys(PRODUCTS)) product: Product;
}

class SandboxOutcomeDto {
  @IsIn(['succeeded', 'failed']) outcome: 'succeeded' | 'failed';
}

interface ProviderEvent {
  id: string;
  type: 'payment.succeeded' | 'payment.failed' | 'refund.succeeded';
  orderId: string;
  providerRef: string;
}

/**
 * Featured listings behind the FEATURE_PAYMENTS flag. Only a local sandbox provider exists:
 * no real money is collected and no card data is ever processed by this API.
 * Webhooks are HMAC-signed, idempotent (duplicate events ignored) and state transitions are guarded.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly enabled: boolean;
  private readonly secret: string;
  private readonly publicUrl: string;

  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, config: ConfigService) {
    this.enabled = config.get<boolean>('FEATURE_PAYMENTS') ?? false;
    this.secret = config.get<string>('PAYMENT_WEBHOOK_SECRET') ?? '';
    this.publicUrl = config.getOrThrow<string>('PUBLIC_URL');
  }

  private assertEnabled() {
    if (!this.enabled) throw new NotFoundException();
  }

  async checkout(user: AuthUser, dto: CheckoutDto, idempotencyKey?: string) {
    this.assertEnabled();
    if (!idempotencyKey || !/^[\w-]{8,80}$/.test(idempotencyKey)) throw new BadRequestException('Idempotency-Key header is required');
    const existing = await this.prisma.order.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.userId !== user.id) throw new ForbiddenException();
      return this.view(existing);
    }
    const property = await this.prisma.property.findFirst({ where: { id: dto.propertyId, userId: user.id, status: 'PUBLISHED' } });
    if (!property) throw new NotFoundException('Only your own published listings can be featured');
    const order = await this.prisma.order.create({
      data: { userId: user.id, propertyId: property.id, product: dto.product, amountCents: PRODUCTS[dto.product].amountCents, currency: 'EUR', provider: 'sandbox', idempotencyKey },
    });
    return this.view(order);
  }

  private view(order: { id: string; status: string; amountCents: number; currency: string; product: string }) {
    return { ...order, sandbox: true, checkoutUrl: `${this.publicUrl}/api/payments/sandbox/${order.id}` };
  }

  sign(body: string) {
    return hmac(this.secret, body);
  }

  /** Simulates the provider calling our webhook (sandbox only). */
  async sandboxComplete(user: AuthUser, orderId: string, outcome: 'succeeded' | 'failed') {
    this.assertEnabled();
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId: user.id } });
    if (!order) throw new NotFoundException();
    const event: ProviderEvent = { id: `evt_${randomUUID()}`, type: outcome === 'succeeded' ? 'payment.succeeded' : 'payment.failed', orderId, providerRef: `sbx_${orderId}` };
    const body = JSON.stringify(event);
    return this.handleWebhook(body, this.sign(body));
  }

  async refund(actor: AuthUser, orderId: string) {
    this.assertEnabled();
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status !== 'PAID') throw new BadRequestException('Only paid orders can be refunded');
    const body = JSON.stringify({ id: `evt_${randomUUID()}`, type: 'refund.succeeded', orderId, providerRef: order.providerRef ?? '' } satisfies ProviderEvent);
    await this.audit.log({ actorId: actor.id, action: 'payments.refund', targetType: 'order', targetId: orderId });
    return this.handleWebhook(body, this.sign(body));
  }

  async cancel(user: AuthUser, orderId: string) {
    this.assertEnabled();
    const { count } = await this.prisma.order.updateMany({ where: { id: orderId, userId: user.id, status: 'PENDING' }, data: { status: 'CANCELED' } });
    if (!count) throw new BadRequestException('Order cannot be canceled');
    return { status: 'CANCELED' };
  }

  async handleWebhook(rawBody: string, signature?: string) {
    this.assertEnabled();
    if (!signature || !this.secret || !safeEqual(this.sign(rawBody), signature)) throw new ForbiddenException('Invalid signature');
    let event: ProviderEvent;
    try {
      event = JSON.parse(rawBody);
    } catch {
      throw new BadRequestException('Invalid payload');
    }
    if (typeof event?.id !== 'string' || typeof event.orderId !== 'string') throw new BadRequestException('Invalid payload');
    const { count } = await this.prisma.webhookEvent.createMany({ data: [{ id: event.id, provider: 'sandbox', type: event.type }], skipDuplicates: true });
    if (!count) return { received: true, duplicate: true };
    const order = await this.prisma.order.findUnique({ where: { id: event.orderId } });
    if (!order) return { received: true, ignored: true };

    if (event.type === 'payment.succeeded' && order.status === 'PENDING') {
      const days = PRODUCTS[order.product as Product]?.days ?? 0;
      await this.prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: order.id }, data: { status: 'PAID', paidAt: new Date(), providerRef: event.providerRef } });
        const p = await tx.property.findUniqueOrThrow({ where: { id: order.propertyId }, select: { featuredUntil: true } });
        const start = p.featuredUntil && p.featuredUntil > new Date() ? p.featuredUntil : new Date();
        await tx.property.update({ where: { id: order.propertyId }, data: { featuredUntil: new Date(start.getTime() + days * 86_400_000) } });
      });
    } else if (event.type === 'payment.failed' && order.status === 'PENDING') {
      await this.prisma.order.update({ where: { id: order.id }, data: { status: 'FAILED' } });
    } else if (event.type === 'refund.succeeded' && order.status === 'PAID') {
      await this.prisma.$transaction([
        this.prisma.order.update({ where: { id: order.id }, data: { status: 'REFUNDED' } }),
        this.prisma.property.update({ where: { id: order.propertyId }, data: { featuredUntil: new Date() } }),
      ]);
    } else {
      this.logger.warn(`Ignored ${event.type} for order in status ${order.status}`);
    }
    return { received: true };
  }
}

@ApiTags('Payments (sandbox)')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('featured')
  @Auth({ verified: true })
  checkout(@GetUser() user: AuthUser, @Body() dto: CheckoutDto, @Headers('idempotency-key') key?: string) {
    return this.payments.checkout(user, dto, key);
  }

  @Post('sandbox/:orderId')
  @Auth()
  @HttpCode(200)
  sandbox(@GetUser() user: AuthUser, @Param('orderId', new ParseUUIDPipe()) id: string, @Body() dto: SandboxOutcomeDto) {
    return this.payments.sandboxComplete(user, id, dto.outcome);
  }

  @Post(':orderId/cancel')
  @Auth()
  @HttpCode(200)
  cancel(@GetUser() user: AuthUser, @Param('orderId', new ParseUUIDPipe()) id: string) {
    return this.payments.cancel(user, id);
  }

  @Post(':orderId/refund')
  @AdminOnly()
  @HttpCode(200)
  refund(@GetUser() user: AuthUser, @Param('orderId', new ParseUUIDPipe()) id: string) {
    return this.payments.refund(user, id);
  }

  @Post('webhook')
  @SkipThrottle()
  @HttpCode(200)
  webhook(@Req() req: RawBodyRequest<Request>, @Headers('x-sandbox-signature') sig?: string) {
    return this.payments.handleWebhook(req.rawBody?.toString('utf8') ?? '', sig);
  }
}

@Module({ providers: [PaymentsService], controllers: [PaymentsController] })
export class PaymentsModule {}
