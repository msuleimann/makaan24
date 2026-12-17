import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Injectable, Logger, Module, NotFoundException, OnModuleDestroy, OnModuleInit, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AuthUser } from '../auth/auth.types';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { Auth } from '../auth/guards/roles.guard';
import { hmac, safeEqual } from '../common/crypto';
import { Prisma } from '../generated/prisma/client';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { PropertyQueryDto } from '../properties/dto/property.dto';
import { PropertiesModule } from '../properties/properties.module';
import { PropertiesService } from '../properties/properties.service';
import { LISTING_INCLUDE, presentPublic } from '../properties/properties.presenter';
import { StorageService } from '../storage/storage.service';

class SavedSearchDto {
  @IsString() @MinLength(1) @MaxLength(80) name: string;
  @IsObject() params: Record<string, unknown>;
  @IsOptional() @IsBoolean() alertsEnabled?: boolean;
}

class SavedSearchUpdateDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsBoolean() alertsEnabled?: boolean;
}

@Injectable()
export class EngagementService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EngagementService.name);
  private timer?: NodeJS.Timeout;
  private readonly webUrl: string;
  private readonly apiUrl: string;
  private readonly alertKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly properties: PropertiesService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    config: ConfigService,
  ) {
    this.webUrl = config.getOrThrow<string>('WEB_URL');
    this.apiUrl = (config.get<string>('API_PUBLIC_URL') || `${this.webUrl}/api`).replace(/\/$/, '');
    // Separate key per purpose, derived from the server secret: an unsubscribe link cannot be used for anything else.
    this.alertKey = hmac(config.getOrThrow<string>('JWT_SECRET'), 'saved-search-unsubscribe');
  }

  /** Signature for the one-click "stop alerts" link of one saved search (no login needed). */
  unsubscribeSignature(id: string) {
    return hmac(this.alertKey, id);
  }

  /** Turns alerts off for one saved search when the signature matches. Idempotent; reveals nothing else. */
  async unsubscribe(id: string, sig: string) {
    if (!sig || !safeEqual(sig, this.unsubscribeSignature(id))) throw new NotFoundException();
    const s = await this.prisma.savedSearch.findUnique({ where: { id }, select: { name: true } });
    if (!s) throw new NotFoundException();
    await this.prisma.savedSearch.update({ where: { id }, data: { alertsEnabled: false } });
    return { stopped: true, name: s.name };
  }

  /** The web search URL of a saved search (same parameter names as the search page, so the link opens the same filters). */
  searchLink(params: unknown) {
    const q = new URLSearchParams();
    const entries = Object.entries((params ?? {}) as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    for (const [k, v] of entries) {
      if (v === undefined || v === null || v === '' || k === 'sort' || k === 'page' || k === 'limit') continue;
      q.set(k === 'countryCode' ? 'country' : k, String(v));
    }
    const qs = q.toString();
    return `${this.webUrl}/search/${qs ? `?${qs}` : ''}`;
  }

  onModuleInit() {
    if (process.env.APP_ENV === 'test') return;
    this.timer = setInterval(() => this.runAlerts().catch((e) => this.logger.error(e.message)), 3600_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async listFavorites(userId: string) {
    const favs = await this.prisma.favorite.findMany({
      where: { userId, property: { status: 'PUBLISHED' } },
      include: { property: { include: LISTING_INCLUDE } },
      orderBy: { createdAt: 'desc' },
    });
    return favs.map((f) => presentPublic(f.property, this.storage));
  }

  async favoriteIds(userId: string) {
    return (await this.prisma.favorite.findMany({ where: { userId }, select: { propertyId: true } })).map((f) => f.propertyId);
  }

  async addFavorite(userId: string, propertyId: string) {
    const exists = await this.prisma.property.count({ where: { id: propertyId, status: 'PUBLISHED' } });
    if (!exists) throw new NotFoundException('Property not found');
    await this.prisma.favorite.upsert({ where: { userId_propertyId: { userId, propertyId } }, create: { userId, propertyId }, update: {} });
    return { favorite: true };
  }

  async removeFavorite(userId: string, propertyId: string) {
    await this.prisma.favorite.deleteMany({ where: { userId, propertyId } });
    return { favorite: false };
  }

  /** Validates saved search parameters with the same rules as the public search. */
  private cleanParams(params: Record<string, unknown>) {
    const dto = plainToInstance(PropertyQueryDto, params, { enableImplicitConversion: true });
    const errors = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
    if (errors.length) throw new BadRequestException('Invalid search parameters');
    const { page: _p, limit: _l, ...rest } = dto;
    return JSON.parse(JSON.stringify(rest)) as Prisma.InputJsonObject;
  }

  async createSavedSearch(userId: string, dto: SavedSearchDto) {
    if ((await this.prisma.savedSearch.count({ where: { userId } })) >= 20) throw new BadRequestException('You can save up to 20 searches');
    return this.prisma.savedSearch.create({ data: { userId, name: dto.name, params: this.cleanParams(dto.params), alertsEnabled: !!dto.alertsEnabled } });
  }

  listSavedSearches(userId: string) {
    return this.prisma.savedSearch.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  async updateSavedSearch(userId: string, id: string, dto: SavedSearchUpdateDto) {
    const { count } = await this.prisma.savedSearch.updateMany({ where: { id, userId }, data: dto });
    if (!count) throw new NotFoundException();
    return this.prisma.savedSearch.findUniqueOrThrow({ where: { id } });
  }

  async deleteSavedSearch(userId: string, id: string) {
    await this.prisma.savedSearch.deleteMany({ where: { id, userId } });
    return { success: true };
  }

  /** Opt-in alerts: notifies about listings published since the last check. */
  async runAlerts() {
    const searches = await this.prisma.savedSearch.findMany({ where: { alertsEnabled: true }, include: { user: { select: { email: true, locale: true, status: true } } }, take: 1000 });
    let sent = 0;
    for (const s of searches) {
      if (s.user.status !== 'ACTIVE') continue;
      const since = s.lastCheckedAt;
      const query = plainToInstance(PropertyQueryDto, { ...(s.params as object), page: 1, limit: 50, sort: 'newest' });
      const result = await this.properties.search(query).catch(() => null);
      await this.prisma.savedSearch.update({ where: { id: s.id }, data: { lastCheckedAt: new Date() } });
      const fresh = result?.data.filter((p) => p.publishedAt && p.publishedAt > since) ?? [];
      if (!fresh.length) continue;
      await this.notifications.create(s.userId, 'savedSearch.matches', { savedSearchId: s.id, name: s.name, count: fresh.length });
      const sig = this.unsubscribeSignature(s.id);
      await this.mail.send(
        s.user.email,
        'savedSearch',
        s.user.locale,
        {
          name: s.name,
          count: fresh.length,
          link: this.searchLink(s.params),
          unsubscribe: `${this.webUrl}/alerts/stop/?id=${s.id}&sig=${sig}`,
        },
        // RFC 8058 one-click unsubscribe for mail clients.
        { 'List-Unsubscribe': `<${this.apiUrl}/saved-searches/${s.id}/unsubscribe?sig=${sig}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      );
      sent++;
    }
    return sent;
  }
}

@ApiTags('Favorites & saved searches')
@Controller()
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  @Get('favorites')
  @Auth()
  list(@GetUser('id') userId: string) {
    return this.engagement.listFavorites(userId);
  }

  @Get('favorites/ids')
  @Auth()
  ids(@GetUser('id') userId: string) {
    return this.engagement.favoriteIds(userId);
  }

  @Put('favorites/:propertyId')
  @Auth()
  add(@GetUser('id') userId: string, @Param('propertyId', new ParseUUIDPipe()) id: string) {
    return this.engagement.addFavorite(userId, id);
  }

  @Delete('favorites/:propertyId')
  @Auth()
  remove(@GetUser('id') userId: string, @Param('propertyId', new ParseUUIDPipe()) id: string) {
    return this.engagement.removeFavorite(userId, id);
  }

  @Get('saved-searches')
  @Auth()
  searches(@GetUser('id') userId: string) {
    return this.engagement.listSavedSearches(userId);
  }

  @Post('saved-searches')
  @Auth()
  createSearch(@GetUser() user: AuthUser, @Body() dto: SavedSearchDto) {
    return this.engagement.createSavedSearch(user.id, dto);
  }

  @Patch('saved-searches/:id')
  @Auth()
  updateSearch(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: SavedSearchUpdateDto) {
    return this.engagement.updateSavedSearch(userId, id, dto);
  }

  /** Public: stop alerts with the signed link from the alert mail (POST only, so link scanners cannot trigger it). */
  @Post('saved-searches/:id/unsubscribe')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  unsubscribe(@Param('id', new ParseUUIDPipe()) id: string, @Query('sig') sig: string) {
    return this.engagement.unsubscribe(id, String(sig ?? ''));
  }

  @Delete('saved-searches/:id')
  @Auth()
  @HttpCode(200)
  deleteSearch(@GetUser('id') userId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.engagement.deleteSavedSearch(userId, id);
  }
}

@Module({ imports: [PropertiesModule], providers: [EngagementService], controllers: [EngagementController], exports: [EngagementService] })
export class EngagementModule {}
