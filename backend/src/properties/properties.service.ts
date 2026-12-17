import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthUser } from '../auth/auth.types';
import { Prisma, PropertyStatus, UserRole } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreatePropertyDto, PropertyQueryDto, UpdatePropertyDto } from './dto/property.dto';

const PUBLIC_INCLUDE = {
  user: { select: { id: true, name: true, phone: true, email: true } },
  images: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
  features: { include: { feature: { select: { id: true, name: true } } } },
} satisfies Prisma.PropertyInclude;

const ORDER_BY: Record<string, Prisma.PropertyOrderByWithRelationInput> = {
  newest: { createdAt: 'desc' },
  oldest: { createdAt: 'asc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' },
  area_desc: { area: 'desc' },
};

@Injectable()
export class PropertiesService {
  private readonly maxImages: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    config: ConfigService,
  ) {
    this.maxImages = config.get<number>('MAX_IMAGES_PER_PROPERTY') ?? 15;
  }

  async create(user: AuthUser, dto: CreatePropertyDto) {
    const { featureIds, ...data } = dto;
    return this.prisma.property.create({
      data: {
        ...data,
        userId: user.id,
        features: featureIds?.length
          ? { create: (await this.validFeatureIds(featureIds)).map((featureId) => ({ featureId })) }
          : undefined,
      },
      include: PUBLIC_INCLUDE,
    });
  }

  async findAll(query: PropertyQueryDto) {
    const where: Prisma.PropertyWhereInput = { status: PropertyStatus.AVAILABLE };
    if (query.purpose) where.purpose = query.purpose;
    if (query.type) where.type = query.type;
    if (query.currency) where.currency = query.currency;
    if (query.city) where.city = { contains: query.city, mode: 'insensitive' };
    if (query.bedrooms !== undefined) where.bedrooms = { gte: query.bedrooms };
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.price = { gte: query.minPrice, lte: query.maxPrice };
    }
    if (query.minArea !== undefined || query.maxArea !== undefined) {
      where.area = { gte: query.minArea, lte: query.maxArea };
    }
    if (query.q) {
      const contains = { contains: query.q, mode: 'insensitive' as const };
      where.OR = [{ title: contains }, { description: contains }, { city: contains }, { address: contains }];
    }

    const [data, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        include: PUBLIC_INCLUDE,
        orderBy: [ORDER_BY[query.sort] ?? ORDER_BY.newest, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.property.count({ where }),
    ]);

    return {
      data,
      meta: { total, page: query.page, limit: query.limit, totalPages: Math.max(1, Math.ceil(total / query.limit)) },
    };
  }

  async findOne(id: string, viewer?: AuthUser | null) {
    const property = await this.prisma.property.findUnique({ where: { id }, include: PUBLIC_INCLUDE });
    if (!property) throw new NotFoundException('Property not found');
    // Listings that are not available are only visible to the owner and admins.
    if (property.status !== PropertyStatus.AVAILABLE && !this.canManage(property.userId, viewer)) {
      throw new NotFoundException('Property not found');
    }
    return property;
  }

  findByUser(userId: string) {
    return this.prisma.property.findMany({
      where: { userId },
      include: PUBLIC_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(id: string, user: AuthUser, dto: UpdatePropertyDto) {
    await this.assertCanManage(id, user);
    const { featureIds, ...data } = dto;
    return this.prisma.$transaction(async (tx) => {
      if (featureIds) {
        const valid = await this.validFeatureIds(featureIds);
        await tx.propertyFeature.deleteMany({ where: { propertyId: id } });
        if (valid.length) {
          await tx.propertyFeature.createMany({ data: valid.map((featureId) => ({ propertyId: id, featureId })) });
        }
      }
      return tx.property.update({ where: { id }, data, include: PUBLIC_INCLUDE });
    });
  }

  async remove(id: string, user: AuthUser) {
    await this.assertCanManage(id, user);
    const images = await this.prisma.propertyImage.findMany({ where: { propertyId: id }, select: { url: true } });
    await this.prisma.property.delete({ where: { id } });
    await Promise.all(images.map((img) => this.storage.deleteByUrl(img.url)));
    return { success: true };
  }

  async addImages(id: string, user: AuthUser, files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('No images uploaded');
    await this.assertCanManage(id, user);
    const existing = await this.prisma.propertyImage.count({ where: { propertyId: id } });
    if (existing + files.length > this.maxImages) {
      throw new BadRequestException(`A listing can have at most ${this.maxImages} images`);
    }
    const urls: string[] = [];
    try {
      for (const file of files) urls.push(await this.storage.saveImage(file));
    } catch (err) {
      await Promise.all(urls.map((u) => this.storage.deleteByUrl(u)));
      throw err;
    }
    await this.prisma.propertyImage.createMany({
      data: urls.map((url, i) => ({ url, propertyId: id, position: existing + i })),
    });
    return this.findImages(id);
  }

  async removeImage(id: string, imageId: string, user: AuthUser) {
    await this.assertCanManage(id, user);
    const image = await this.prisma.propertyImage.findFirst({ where: { id: imageId, propertyId: id } });
    if (!image) throw new NotFoundException('Image not found');
    await this.prisma.propertyImage.delete({ where: { id: imageId } });
    await this.storage.deleteByUrl(image.url);
    return this.findImages(id);
  }

  async reorderImages(id: string, user: AuthUser, imageIds: string[]) {
    await this.assertCanManage(id, user);
    const images = await this.prisma.propertyImage.findMany({ where: { propertyId: id }, select: { id: true } });
    const known = new Set(images.map((i) => i.id));
    if (imageIds.length !== known.size || imageIds.some((i) => !known.has(i))) {
      throw new BadRequestException('imageIds must contain every image of the listing exactly once');
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [position, imageId] of imageIds.entries()) {
        await tx.propertyImage.update({ where: { id: imageId }, data: { position } });
      }
    });
    return this.findImages(id);
  }

  listFeatures() {
    return this.prisma.feature.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }

  async getStats() {
    const [available, cities] = await Promise.all([
      this.prisma.property.count({ where: { status: PropertyStatus.AVAILABLE } }),
      this.prisma.property.groupBy({
        by: ['city'],
        where: { status: PropertyStatus.AVAILABLE },
        _count: { _all: true },
        orderBy: { _count: { city: 'desc' } },
        take: 8,
      }),
    ]);
    return { available, cities: cities.map((c) => ({ city: c.city, count: (c._count as { _all: number })._all })) };
  }

  private findImages(propertyId: string) {
    return this.prisma.propertyImage.findMany({
      where: { propertyId },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private canManage(ownerId: string, user?: AuthUser | null) {
    return !!user && (user.id === ownerId || user.role === UserRole.ADMIN);
  }

  private async assertCanManage(id: string, user: AuthUser) {
    const property = await this.prisma.property.findUnique({ where: { id }, select: { userId: true } });
    if (!property) throw new NotFoundException('Property not found');
    if (!this.canManage(property.userId, user)) throw new ForbiddenException('You cannot modify this listing');
  }

  private async validFeatureIds(ids: string[]) {
    const unique = Array.from(new Set(ids));
    const found = await this.prisma.feature.findMany({ where: { id: { in: unique } }, select: { id: true } });
    if (found.length !== unique.length) throw new BadRequestException('Unknown feature id');
    return unique;
  }
}
