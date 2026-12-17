import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service';
import { AuthUser, STAFF_ROLES } from '../auth/auth.types';
import { sha256 } from '../common/crypto';
import { buildSearchText, expandTerm, normalizeSearch } from '../common/search-text';
import { Prisma, PropertyStatus, PropertyType } from '../generated/prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { marketOf } from '../places/markets';
import { centresInBox, PLACE_CENTRES, mapPosition } from '../places/places.centres';
import { PlacesService } from '../places/places.service';
import { StorageService, StoredImage } from '../storage/storage.service';
import { CreatePropertyDto, ListingAction, PropertyQueryDto, UpdatePropertyDto } from './dto/property.dto';
import { LISTING_INCLUDE, ListingRow, presentPrivate, presentPublic } from './properties.presenter';

const MAP_LIMIT = 500;
const RESIDENTIAL: PropertyType[] = ['APARTMENT', 'HOUSE', 'VILLA'];
/** Non-residential buildings: § 87 GEG/GModG requires heat and electricity values separately. */
const NON_RESIDENTIAL: PropertyType[] = ['OFFICE', 'COMMERCIAL'];
const ORDER_BY: Record<string, Prisma.PropertyOrderByWithRelationInput> = {
  newest: { publishedAt: 'desc' },
  oldest: { publishedAt: 'asc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  area_desc: { area: 'desc' },
};
/** Owner may trigger these transitions from the listed source states. */
const TRANSITIONS: Record<ListingAction, PropertyStatus[]> = {
  submit: ['DRAFT', 'REJECTED', 'PAUSED', 'EXPIRED'],
  pause: ['PUBLISHED'],
  resume: ['PAUSED'],
  markSold: ['PUBLISHED', 'PAUSED'],
  markRented: ['PUBLISHED', 'PAUSED'],
  renew: ['PUBLISHED', 'EXPIRED'],
  archive: ['DRAFT', 'REJECTED', 'PAUSED', 'SOLD', 'RENTED', 'EXPIRED', 'PUBLISHED'],
};
const SCAM_PATTERNS = [/western\s*union/i, /moneygram/i, /bitcoin|crypto|usdt/i, /vorkasse|anzahlung vor besichtigung/i, /https?:\/\//i, /wa\.me|t\.me|telegram/i];

/** Rounds coordinates to roughly 500 m so the exact location is never stored. */
const approx = (v?: number) => (v == null ? undefined : Math.round(v * 200) / 200);

@Injectable()
export class PropertiesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PropertiesService.name);
  private readonly maxImages: number;
  private readonly quotaBytes: number;
  private readonly maxPerDay: number;
  private readonly ttlDays: number;
  private readonly reviewAll: boolean;
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly places: PlacesService,
    config: ConfigService,
  ) {
    this.maxImages = config.getOrThrow<number>('MAX_IMAGES_PER_PROPERTY');
    this.quotaBytes = config.getOrThrow<number>('STORAGE_QUOTA_MB') * 1024 * 1024;
    this.maxPerDay = config.getOrThrow<number>('MAX_NEW_LISTINGS_PER_DAY');
    this.ttlDays = config.getOrThrow<number>('LISTING_TTL_DAYS');
    this.reviewAll = config.get('LISTING_REVIEW') === 'all';
  }

  onModuleInit() {
    if (process.env.APP_ENV === 'test') return;
    this.timer = setInterval(() => this.expireListings().catch((e) => this.logger.error(e.message)), 3600_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ───────────────────────────── reads ─────────────────────────────

  private publicWhere(): Prisma.PropertyWhereInput {
    return { status: 'PUBLISHED', OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
  }

  async search(query: PropertyQueryDto) {
    const where = this.searchWhere(query);
    const [rows, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        include: LISTING_INCLUDE,
        orderBy: [ORDER_BY[query.sort] ?? ORDER_BY.newest, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.property.count({ where }),
    ]);
    return {
      data: rows.map((r) => presentPublic(r, this.storage)),
      meta: { total, page: query.page, limit: query.limit, totalPages: Math.max(1, Math.ceil(total / query.limit)) },
    };
  }

  /**
   * Map markers for the same filters as the list (page and sort ignored). Positions are the rounded
   * listing position or the district/city centre – never an address. Capped; the list stays the full result.
   */
  async mapPoints(query: PropertyQueryDto) {
    const where = this.searchWhere(query);
    const rows = await this.prisma.property.findMany({
      where,
      select: { id: true, title: true, price: true, currency: true, purpose: true, rentPeriod: true, latApprox: true, lngApprox: true, districtKey: true, cityKey: true },
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      take: MAP_LIMIT + 1,
    });
    const points = rows.slice(0, MAP_LIMIT).flatMap((r) => {
      const pos = mapPosition(r);
      return pos ? [{ id: r.id, title: r.title, price: r.price, currency: r.currency, purpose: r.purpose, rentPeriod: r.rentPeriod, ...pos }] : [];
    });
    return { points, truncated: rows.length > MAP_LIMIT, withoutPosition: Math.min(rows.length, MAP_LIMIT) - points.length };
  }

  private searchWhere(query: PropertyQueryDto): Prisma.PropertyWhereInput {
    const usesPrice = query.minPrice !== undefined || query.maxPrice !== undefined || query.sort === 'price_asc' || query.sort === 'price_desc';
    if (usesPrice && !query.currency) {
      // Amounts in different currencies cannot be compared as raw numbers.
      throw new BadRequestException({ message: 'currency is required when filtering or sorting by price', code: 'CURRENCY_REQUIRED' });
    }
    if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
      throw new BadRequestException('minPrice must not be greater than maxPrice');
    }
    const and: Prisma.PropertyWhereInput[] = [this.publicWhere()];
    const eq = <K extends keyof Prisma.PropertyWhereInput>(key: K, value: Prisma.PropertyWhereInput[K] | undefined) => {
      if (value !== undefined) and.push({ [key]: value } as Prisma.PropertyWhereInput);
    };
    eq('purpose', query.purpose);
    eq('rentPeriod', query.rentPeriod);
    eq('type', query.type);
    eq('currency', query.currency);
    eq('countryCode', query.countryCode);
    if (query.place) {
      const place = this.places.get(query.place);
      if (!place) throw new BadRequestException({ message: 'Unknown place', code: 'UNKNOWN_PLACE' });
      if (query.countryCode && query.countryCode !== place.country) {
        throw new BadRequestException({ message: 'The place is not in the selected country', code: 'PLACE_COUNTRY_MISMATCH' });
      }
      const column = place.kind === 'district' ? 'districtKey' : place.kind === 'city' ? 'cityKey' : 'regionKey';
      and.push({ [column]: place.key } as Prisma.PropertyWhereInput);
    }
    if (query.postalCode) and.push({ postalCode: { startsWith: query.postalCode.replace(/\s/g, '') } });
    if (query.bedrooms !== undefined) and.push({ bedrooms: { gte: query.bedrooms } });
    if (query.rooms !== undefined) and.push({ rooms: { gte: query.rooms } });
    if (query.minPrice !== undefined || query.maxPrice !== undefined) and.push({ price: { gte: query.minPrice, lte: query.maxPrice } });
    if (query.minArea !== undefined || query.maxArea !== undefined) and.push({ area: { gte: query.minArea, lte: query.maxArea } });
    const terms = [...normalizeSearch(query.q ?? '').split(' '), ...normalizeSearch(query.city ?? '').split(' ')].filter((t) => t.length > 1).slice(0, 8);
    for (const term of terms) and.push({ OR: expandTerm(term).map((t) => ({ searchText: { contains: t } })) });
    if (query.bbox) and.push(this.boxWhere(query.bbox));
    return { AND: and };
  }

  /** Inside the map area: own rounded position, or (without one) the district centre, or the city centre. */
  private boxWhere(bbox: string): Prisma.PropertyWhereInput {
    const [west, south, east, north] = bbox.split(',').map(Number);
    if (!(west < east && south < north && south >= -90 && north <= 90 && west >= -180 && east <= 180)) {
      throw new BadRequestException({ message: 'Invalid map area', code: 'INVALID_BBOX' });
    }
    const { districts, cities } = centresInBox({ west, south, east, north });
    return {
      OR: [
        { latApprox: { gte: south, lte: north }, lngApprox: { gte: west, lte: east } },
        { latApprox: null, districtKey: { in: districts } },
        // City centre only when the district has no centre of its own (or is unknown).
        { latApprox: null, cityKey: { in: cities }, OR: [{ districtKey: null }, { districtKey: { notIn: Object.keys(PLACE_CENTRES) } }] },
      ],
    };
  }

  /** Public detail. Unpublished listings are visible only to the owner, agency members and staff. */
  async findOne(id: string, viewer?: AuthUser | null) {
    const p = await this.prisma.property.findUnique({ where: { id }, include: LISTING_INCLUDE });
    if (!p) throw new NotFoundException('Property not found');
    const isPublic = p.status === 'PUBLISHED' && (!p.expiresAt || p.expiresAt > new Date());
    const canManage = viewer ? await this.canManage(p, viewer) : false;
    // canManage: may see the private view (incl. staff). canEdit: may change it through the owner endpoints.
    const priceHistory = await this.priceHistory(p.id);
    if (canManage) return { ...(await this.presentForOwner(p, viewer!)), priceHistory, canManage: true, canEdit: await this.canManage(p, viewer!, 'write') };
    if (!isPublic) throw new NotFoundException('Property not found');
    return { ...presentPublic(p, this.storage), priceHistory, canManage: false, canEdit: false };
  }

  /** Recorded price changes, oldest first (at most the last 20). */
  private async priceHistory(propertyId: string) {
    const rows = await this.prisma.priceChange.findMany({
      where: { propertyId },
      orderBy: { changedAt: 'desc' },
      take: 20,
      select: { oldPrice: true, newPrice: true, oldCurrency: true, newCurrency: true, changedAt: true },
    });
    return rows.reverse();
  }

  /**
   * Aggregated numbers for the advertiser's own listings (and their agencies' listings): no viewer
   * identities, only counts. Views are counted per day without personal data.
   */
  async mineStats(user: AuthUser) {
    const agencyIds = (await this.prisma.agencyMember.findMany({ where: { userId: user.id }, select: { agencyId: true } })).map((a) => a.agencyId);
    const own: Prisma.PropertyWhereInput = { OR: [{ userId: user.id }, ...(agencyIds.length ? [{ agencyId: { in: agencyIds } }] : [])] };
    const since = new Date(Date.now() - 30 * 86_400_000);
    since.setUTCHours(0, 0, 0, 0);
    const [byStatus, views, favorites, conversations] = await Promise.all([
      this.prisma.property.groupBy({ by: ['status'], where: own, _count: { _all: true } }),
      this.prisma.propertyViewDaily.groupBy({ by: ['day'], where: { property: own, day: { gte: since } }, _sum: { count: true }, orderBy: { day: 'asc' } }),
      this.prisma.favorite.count({ where: { property: own } }),
      this.prisma.conversation.count({ where: { property: own, createdAt: { gte: since } } }),
    ]);
    const daily = views.map((v) => ({ day: v.day.toISOString().slice(0, 10), views: v._sum.count ?? 0 }));
    return {
      listings: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
      views30d: daily.reduce((a, d) => a + d.views, 0),
      viewsDaily: daily,
      favorites,
      conversations30d: conversations,
      since: since.toISOString(),
    };
  }

  async findMine(user: AuthUser) {
    const agencyIds = (await this.prisma.agencyMember.findMany({ where: { userId: user.id }, select: { agencyId: true } })).map((a) => a.agencyId);
    const rows = await this.prisma.property.findMany({
      where: { OR: [{ userId: user.id }, ...(agencyIds.length ? [{ agencyId: { in: agencyIds } }] : [])] },
      include: LISTING_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });
    return Promise.all(rows.map((r) => this.presentForOwner(r, user)));
  }

  private async presentForOwner(p: ListingRow, viewer: AuthUser) {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const [views, favorites] = await Promise.all([
      this.prisma.propertyViewDaily.aggregate({ where: { propertyId: p.id, day: { gte: since } }, _sum: { count: true } }),
      this.prisma.favorite.count({ where: { propertyId: p.id } }),
    ]);
    return presentPrivate(p, this.storage, { views30d: views._sum.count ?? 0, favorites, staff: STAFF_ROLES.includes(viewer.role) });
  }

  async recordView(id: string) {
    const exists = await this.prisma.property.count({ where: { id, ...this.publicWhere() } });
    if (!exists) return { counted: false };
    const day = new Date(new Date().toISOString().slice(0, 10));
    await this.prisma.propertyViewDaily.upsert({
      where: { propertyId_day: { propertyId: id, day } },
      create: { propertyId: id, day, count: 1 },
      update: { count: { increment: 1 } },
    });
    return { counted: true };
  }

  listFeatures() {
    return this.prisma.feature.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }

  async stats() {
    const [available, cities] = await Promise.all([
      this.prisma.property.count({ where: this.publicWhere() }),
      this.prisma.property.groupBy({ by: ['cityKey', 'countryCode'], where: { ...this.publicWhere(), cityKey: { not: null } }, _count: { _all: true }, orderBy: { _count: { cityKey: 'desc' } }, take: 12 }),
    ]);
    return {
      available,
      // Cities with published listings, with names in all three languages (from the place keys).
      cities: cities.map((c) => ({ key: c.cityKey!, countryCode: c.countryCode, names: this.places.get(c.cityKey)?.names, count: c._count._all })),
    };
  }

  /** Published listing ids for sitemaps. */
  sitemap() {
    return this.prisma.property.findMany({ where: this.publicWhere(), select: { id: true, title: true, updatedAt: true }, orderBy: { publishedAt: 'desc' }, take: 50_000 });
  }

  // ───────────────────────────── writes ─────────────────────────────

  async create(user: AuthUser, dto: CreatePropertyDto) {
    if (!user.emailVerifiedAt) throw new ForbiddenException({ message: 'Please verify your email address first', code: 'EMAIL_NOT_VERIFIED' });
    const since = new Date(Date.now() - 86_400_000);
    const recent = await this.prisma.property.count({ where: { userId: user.id, createdAt: { gte: since } } });
    if (recent >= this.maxPerDay) throw new HttpException('Daily listing limit reached', HttpStatus.TOO_MANY_REQUESTS);
    if (dto.agencyId) await this.assertAgencyMember(user.id, dto.agencyId);

    const { featureIds, lat, lng, ...data } = dto;
    this.assertCurrency(data.countryCode, data.currency);
    const features = featureIds?.length ? await this.validFeatureIds(featureIds) : [];
    const created = await this.prisma.property.create({
      data: {
        ...data,
        latApprox: approx(lat),
        lngApprox: approx(lng),
        userId: user.id,
        status: 'DRAFT',
        ...this.derived({ ...data }),
        features: features.length ? { create: features.map((featureId) => ({ featureId })) } : undefined,
      },
      select: { id: true },
    });
    await this.audit.log({ actorId: user.id, action: 'listing.created', targetType: 'listing', targetId: created.id });
    return this.findOne(created.id, user);
  }

  async update(id: string, user: AuthUser, dto: UpdatePropertyDto) {
    const current = await this.loadManageable(id, user);
    if (current.status === 'ARCHIVED') throw new BadRequestException('Archived listings cannot be edited');
    if (dto.agencyId) await this.assertAgencyMember(user.id, dto.agencyId);
    const { featureIds, lat, lng, ...data } = dto;
    const merged = { ...current, ...data };
    this.assertCurrency(merged.countryCode, merged.currency);
    const features = featureIds ? await this.validFeatureIds(featureIds) : undefined;

    const priceChanged =
      (data.price !== undefined && data.price !== current.price) || (data.currency !== undefined && data.currency !== current.currency);
    await this.prisma.$transaction(async (tx) => {
      // Price history: only changes after the first publication, exactly as edited.
      if (priceChanged && current.publishedAt) {
        await tx.priceChange.create({
          data: { propertyId: id, oldPrice: current.price, newPrice: merged.price, oldCurrency: current.currency, newCurrency: merged.currency },
        });
      }
      if (features) {
        await tx.propertyFeature.deleteMany({ where: { propertyId: id } });
        if (features.length) await tx.propertyFeature.createMany({ data: features.map((featureId) => ({ propertyId: id, featureId })) });
      }
      await tx.property.update({
        where: { id },
        data: {
          ...data,
          latApprox: lat === undefined ? undefined : approx(lat),
          lngApprox: lng === undefined ? undefined : approx(lng),
          ...this.derived(merged),
        },
      });
    });

    // Substantial edits of a published listing are re-checked; flagged ones go back to review.
    if (current.status === 'PUBLISHED') {
      const flags = await this.riskFlags(id);
      if (flags.length) {
        await this.prisma.property.update({ where: { id }, data: { status: 'PENDING_REVIEW', reviewFlags: flags } });
      }
    }
    return this.findOne(id, user);
  }

  async remove(id: string, user: AuthUser) {
    await this.assertCanRemove(await this.loadManageable(id, user), user);
    const images = await this.prisma.propertyImage.findMany({ where: { propertyId: id }, select: { storageKey: true } });
    await this.prisma.property.delete({ where: { id } });
    await Promise.all(images.map((i) => this.storage.delete(i.storageKey)));
    await this.audit.log({ actorId: user.id, action: 'listing.deleted', targetType: 'listing', targetId: id });
    return { success: true };
  }

  async transition(id: string, user: AuthUser, action: ListingAction) {
    const p = await this.loadManageable(id, user);
    if (action === 'archive') await this.assertCanRemove(p, user);
    if (!TRANSITIONS[action].includes(p.status)) {
      throw new BadRequestException({ message: `Action ${action} is not possible in status ${p.status}`, code: 'INVALID_TRANSITION' });
    }
    const now = new Date();
    const expiresAt = new Date(Date.now() + this.ttlDays * 86_400_000);
    let data: Prisma.PropertyUpdateInput;
    switch (action) {
      case 'submit':
      case 'renew': {
        if (!user.emailVerifiedAt) throw new ForbiddenException({ message: 'Please verify your email address first', code: 'EMAIL_NOT_VERIFIED' });
        if (action === 'submit') this.assertPublishable(p);
        const flags = await this.riskFlags(id);
        const review = action === 'submit' && (this.reviewAll || flags.length > 0);
        data = review
          ? { status: 'PENDING_REVIEW', reviewFlags: flags, statusReason: null }
          : { status: 'PUBLISHED', publishedAt: p.publishedAt && action === 'renew' ? p.publishedAt : now, expiresAt, reviewFlags: flags, statusReason: null };
        break;
      }
      case 'pause':
        data = { status: 'PAUSED' };
        break;
      case 'resume':
        data = p.expiresAt && p.expiresAt < now ? { status: 'EXPIRED' } : { status: 'PUBLISHED' };
        break;
      case 'markSold':
        data = { status: 'SOLD' };
        break;
      case 'markRented':
        data = { status: 'RENTED' };
        break;
      case 'archive':
        data = { status: 'ARCHIVED' };
        break;
    }
    await this.prisma.property.update({ where: { id }, data });
    await this.audit.log({ actorId: user.id, action: `listing.${action}`, targetType: 'listing', targetId: id });
    return this.findOne(id, user);
  }

  /** Moderation decision by staff (approve / reject / take down) with a statement of reasons. */
  async moderate(id: string, staff: AuthUser, decision: 'approve' | 'reject', reason?: string) {
    const p = await this.prisma.property.findUnique({ where: { id }, select: { id: true, status: true, userId: true, title: true, publishedAt: true } });
    if (!p) throw new NotFoundException('Property not found');
    if (decision === 'reject' && !reason?.trim()) throw new BadRequestException('A reason is required');
    if (decision === 'approve') {
      if (p.status !== 'PENDING_REVIEW') throw new BadRequestException('Only listings pending review can be approved');
      await this.prisma.property.update({
        where: { id },
        data: { status: 'PUBLISHED', publishedAt: p.publishedAt ?? new Date(), expiresAt: new Date(Date.now() + this.ttlDays * 86_400_000), statusReason: null },
      });
    } else {
      await this.prisma.property.update({ where: { id }, data: { status: 'REJECTED', statusReason: reason } });
    }
    await this.audit.log({ actorId: staff.id, action: `moderation.listing_${decision}`, targetType: 'listing', targetId: id, reason });
    await this.notifications.create(p.userId, `listing.${decision === 'approve' ? 'approved' : 'rejected'}`, { propertyId: id, title: p.title, reason });
    return { success: true };
  }

  // ───────────────────────────── images ─────────────────────────────

  async addImages(id: string, user: AuthUser, files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('No images uploaded');
    const p = await this.loadManageable(id, user);
    // Cheap pre-check before doing expensive image processing.
    if (p.images.length + files.length > this.maxImages) throw new BadRequestException(`A listing can have at most ${this.maxImages} images`);

    const stored: StoredImage[] = [];
    try {
      for (const f of files) stored.push(await this.storage.saveImage(f));
      const bytes = stored.reduce((s, i) => s + i.bytes, 0);
      await this.prisma.$transaction(async (tx) => {
        // Serialises concurrent uploads for the same listing so the image limit cannot be bypassed.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
        const count = await tx.propertyImage.count({ where: { propertyId: id } });
        if (count + stored.length > this.maxImages) throw new BadRequestException(`A listing can have at most ${this.maxImages} images`);
        const used = await tx.propertyImage.aggregate({ where: { property: { userId: p.userId } }, _sum: { bytes: true } });
        if ((used._sum.bytes ?? 0) + bytes > this.quotaBytes) {
          throw new HttpException({ message: 'Storage quota exceeded', code: 'QUOTA_EXCEEDED' }, HttpStatus.PAYLOAD_TOO_LARGE);
        }
        await tx.propertyImage.createMany({ data: stored.map((s, i) => ({ ...s, propertyId: id, position: count + i })) });
      });
    } catch (err) {
      await Promise.all(stored.map((s) => this.storage.delete(s.storageKey)));
      throw err;
    }
    return (await this.findOne(id, user)).images;
  }

  async removeImage(id: string, imageId: string, user: AuthUser) {
    await this.loadManageable(id, user);
    const image = await this.prisma.propertyImage.findFirst({ where: { id: imageId, propertyId: id } });
    if (!image) throw new NotFoundException('Image not found');
    await this.prisma.propertyImage.delete({ where: { id: imageId } });
    await this.storage.delete(image.storageKey);
    return (await this.findOne(id, user)).images;
  }

  async reorderImages(id: string, user: AuthUser, imageIds: string[]) {
    const p = await this.loadManageable(id, user);
    const known = new Set(p.images.map((i) => i.id));
    if (imageIds.length !== known.size || new Set(imageIds).size !== imageIds.length || imageIds.some((i) => !known.has(i))) {
      throw new BadRequestException('imageIds must contain every image of the listing exactly once');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [position, imageId] of imageIds.entries()) await tx.propertyImage.update({ where: { id: imageId }, data: { position } });
    });
    return (await this.findOne(id, user)).images;
  }

  // ───────────────────────────── jobs ─────────────────────────────

  async expireListings() {
    const due = await this.prisma.property.findMany({ where: { status: 'PUBLISHED', expiresAt: { lt: new Date() } }, select: { id: true, userId: true, title: true }, take: 500 });
    for (const p of due) {
      await this.prisma.property.update({ where: { id: p.id }, data: { status: 'EXPIRED' } });
      await this.notifications.create(p.userId, 'listing.expired', { propertyId: p.id, title: p.title });
    }
    return due.length;
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private derived(d: { title?: string; description?: string; city?: string; district?: string | null; postalCode?: string | null; country?: string; countryCode?: string | null; purpose?: string; rentPeriod?: string | null }) {
    const keys = this.places.resolve(d.countryCode, d.city, d.district);
    // Place names in all three languages make free-text search work across languages ("Mezzeh" finds "المزة").
    const placeNames = [keys.cityKey, keys.districtKey, keys.regionKey].flatMap((k) => {
      const p = this.places.get(k);
      return p ? [p.names.ar, p.names.de, p.names.en] : [];
    });
    return {
      ...keys,
      searchText: buildSearchText([d.title, d.description, d.city, d.district, d.postalCode, d.country, ...placeNames]),
      contentHash: d.title && d.description ? sha256(normalizeSearch(`${d.title} ${d.description}`)) : undefined,
      rentPeriod: d.purpose === 'RENT' ? ((d.rentPeriod as 'MONTHLY' | 'SHORT_TERM' | null) ?? 'MONTHLY') : null,
    };
  }

  /** Listings are priced in a currency of their market (EUR in Germany, USD or SYP in Syria); no silent conversion. */
  private assertCurrency(countryCode: string | null | undefined, currency: string | null | undefined) {
    const market = marketOf(countryCode);
    if (market && currency && !market.currencies.includes(currency as 'EUR')) {
      throw new BadRequestException({ message: `Listings in ${market.code} must be priced in ${market.currencies.join(' or ')}`, code: 'CURRENCY_NOT_ALLOWED', allowed: market.currencies });
    }
  }

  /** Mandatory information before a listing can be published (incl. German legal requirements). */
  private assertPublishable(p: ListingRow) {
    const missing: string[] = [];
    if (!p.images.length) missing.push('images');
    if (p.countryCode === 'DE') {
      if (p.purpose === 'RENT' && p.serviceCharges == null) missing.push('serviceCharges');
      if (p.purpose === 'RENT' && p.deposit == null) missing.push('deposit');
      if (p.purpose === 'SALE' && !p.commission) missing.push('commission');
      if (RESIDENTIAL.includes(p.type)) {
        if (!p.energyCertificateType) missing.push('energyCertificateType');
        if (p.energyCertificateType === 'DEMAND' || p.energyCertificateType === 'CONSUMPTION') {
          if (p.energyValue == null) missing.push('energyValue');
          if (!p.energyCarrier) missing.push('energyCarrier');
          if (!p.constructionYear) missing.push('constructionYear');
        }
      } else if (NON_RESIDENTIAL.includes(p.type)) {
        if (!p.energyCertificateType) missing.push('energyCertificateType');
        if (p.energyCertificateType === 'DEMAND' || p.energyCertificateType === 'CONSUMPTION') {
          if (p.energyValue == null) missing.push('energyValue');
          if (p.energyValueElectricity == null) missing.push('energyValueElectricity');
          if (!p.energyCarrier) missing.push('energyCarrier');
        }
      }
    }
    if (missing.length) throw new BadRequestException({ message: 'Listing is incomplete', code: 'INCOMPLETE', missing });
  }

  /** Signals for human review. They never block automatically; they route the listing to moderation. */
  async riskFlags(id: string): Promise<string[]> {
    const p = await this.prisma.property.findUniqueOrThrow({ where: { id }, include: { user: { select: { createdAt: true } } } });
    const flags: string[] = [];
    if (Date.now() - p.user.createdAt.getTime() < 24 * 3600_000) flags.push('new_account');
    if (p.contentHash) {
      const dup = await this.prisma.property.count({ where: { contentHash: p.contentHash, id: { not: id }, userId: { not: p.userId } } });
      if (dup) flags.push('duplicate_content');
    }
    if (SCAM_PATTERNS.some((re) => re.test(`${p.title} ${p.description}`))) flags.push('suspicious_text');
    if (/[\w.+-]+@[\w-]+\.[\w.]+|(\+?\d[\d\s/-]{7,}\d)/.test(p.description)) flags.push('contact_in_text');
    if (p.currency === 'EUR' && p.countryCode === 'DE' && p.purpose === 'RENT' && p.price > 0 && p.price / p.area < 3) flags.push('price_outlier');
    if (p.currency === 'EUR' && p.countryCode === 'DE' && p.purpose === 'SALE' && p.price > 0 && p.price / p.area < 300) flags.push('price_outlier');
    return flags;
  }

  /**
   * Who may manage a listing: its creator and members of its agency. Staff may VIEW every listing,
   * but change other people's listings only through the moderation endpoints (reason, notification, audit log).
   */
  private async canManage(p: { userId: string; agencyId: string | null }, user: AuthUser, mode: 'view' | 'write' = 'view') {
    if (user.id === p.userId) return true;
    if (mode === 'view' && STAFF_ROLES.includes(user.role)) return true;
    if (!p.agencyId) return false;
    return (await this.prisma.agencyMember.count({ where: { agencyId: p.agencyId, userId: user.id } })) > 0;
  }

  private async loadManageable(id: string, user: AuthUser) {
    const p = await this.prisma.property.findUnique({ where: { id }, include: LISTING_INCLUDE });
    if (!p) throw new NotFoundException('Property not found');
    if (!(await this.canManage(p, user, 'write'))) throw new ForbiddenException('You cannot modify this listing');
    return p;
  }

  /** Deleting or archiving: only the creator or an OWNER of the listing's agency (not every agency member). */
  private async assertCanRemove(p: { userId: string; agencyId: string | null }, user: AuthUser) {
    if (user.id === p.userId) return;
    const owner = p.agencyId ? await this.prisma.agencyMember.count({ where: { agencyId: p.agencyId, userId: user.id, role: 'OWNER' } }) : 0;
    if (!owner) throw new ForbiddenException({ message: 'Only the creator or the agency owner can remove this listing', code: 'OWNER_REQUIRED' });
  }

  private async assertAgencyMember(userId: string, agencyId: string) {
    if (!(await this.prisma.agencyMember.count({ where: { userId, agencyId } }))) throw new ForbiddenException('You are not a member of this agency');
  }

  private async validFeatureIds(ids: string[]) {
    const unique = Array.from(new Set(ids));
    const found = await this.prisma.feature.count({ where: { id: { in: unique } } });
    if (found !== unique.length) throw new BadRequestException('Unknown feature id');
    return unique;
  }
}
