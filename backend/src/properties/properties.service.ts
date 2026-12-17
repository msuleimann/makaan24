import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePropertyDto, UpdatePropertyDto } from './dto/property.dto';
import { PropertyType, PropertyStatus, UserRole } from '@prisma/client';

@Injectable()
export class PropertiesService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: CreatePropertyDto) {
    return this.prisma.property.create({
      data: {
        title: dto.title,
        description: dto.description,
        price: dto.price,
        area: dto.area,
        bedrooms: dto.bedrooms,
        bathrooms: dto.bathrooms,
        type: dto.type,
        status: dto.status || PropertyStatus.AVAILABLE,
        address: dto.address,
        city: dto.city,
        country: dto.country,
        userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        images: true,
        features: {
          include: {
            feature: true,
          },
        },
      },
    });
  }

  async findAll(query: any) {
    const {
      page = 1,
      limit = 10,
      minPrice,
      maxPrice,
      minArea,
      maxArea,
      bedrooms,
      bathrooms,
      type,
      city,
      status = PropertyStatus.AVAILABLE,
    } = query;

    const skip = (page - 1) * limit;
    const take = +limit;

    const where: any = {
      status,
    };

    if (minPrice) where.price = { ...where.price, gte: +minPrice };
    if (maxPrice) where.price = { ...where.price, lte: +maxPrice };
    if (minArea) where.area = { ...where.area, gte: +minArea };
    if (maxArea) where.area = { ...where.area, lte: +maxArea };
    if (bedrooms) where.bedrooms = +bedrooms;
    if (bathrooms) where.bathrooms = +bathrooms;
    if (type && Object.values(PropertyType).includes(type)) where.type = type;
    if (city) where.city = { contains: city, mode: 'insensitive' };

    const [properties, total] = await Promise.all([
      this.prisma.property.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          images: true,
          features: {
            include: {
              feature: true,
            },
          },
        },
        skip,
        take,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.property.count({ where }),
    ]);

    return {
      data: properties,
      meta: {
        total,
        page: +page,
        limit: +limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const property = await this.prisma.property.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        images: true,
        features: {
          include: {
            feature: true,
          },
        },
      },
    });

    if (!property) {
      throw new NotFoundException(`العقار برقم ${id} غير موجود`);
    }

    return property;
  }

  async update(id: string, userId: string, role: UserRole, dto: UpdatePropertyDto) {
    // تحقق من وجود العقار
    const property = await this.prisma.property.findUnique({
      where: { id },
    });

    if (!property) {
      throw new NotFoundException(`العقار برقم ${id} غير موجود`);
    }

    // تحقق من الصلاحيات
    if (property.userId !== userId && role !== UserRole.ADMIN) {
      throw new ForbiddenException('ليس لديك صلاحية لتعديل هذا العقار');
    }

    // تحضير البيانات للتحديث
    const propertyData: any = {};
    
    if (dto.title !== undefined) propertyData.title = dto.title;
    if (dto.description !== undefined) propertyData.description = dto.description;
    if (dto.price !== undefined) propertyData.price = dto.price;
    if (dto.area !== undefined) propertyData.area = dto.area;
    if (dto.bedrooms !== undefined) propertyData.bedrooms = dto.bedrooms;
    if (dto.bathrooms !== undefined) propertyData.bathrooms = dto.bathrooms;
    if (dto.type !== undefined) propertyData.type = dto.type;
    if (dto.status !== undefined) propertyData.status = dto.status;
    if (dto.address !== undefined) propertyData.address = dto.address;
    if (dto.city !== undefined) propertyData.city = dto.city;
    if (dto.country !== undefined) propertyData.country = dto.country;

    // تحديث العقار
    return this.prisma.property.update({
      where: { id },
      data: propertyData,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        images: true,
        features: {
          include: {
            feature: true,
          },
        },
      },
    });
  }

  async remove(id: string, userId: string, role: UserRole) {
    // تحقق من وجود العقار
    const property = await this.prisma.property.findUnique({
      where: { id },
    });

    if (!property) {
      throw new NotFoundException(`العقار برقم ${id} غير موجود`);
    }

    // تحقق من الصلاحيات
    if (property.userId !== userId && role !== UserRole.ADMIN) {
      throw new ForbiddenException('ليس لديك صلاحية لحذف هذا العقار');
    }

    // حذف العقار
    await this.prisma.property.delete({
      where: { id },
    });

    return { message: 'تم حذف العقار بنجاح' };
  }

  async findByUser(userId: string) {
    return this.prisma.property.findMany({
      where: { userId },
      include: {
        images: true,
        features: {
          include: {
            feature: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async addFeature(propertyId: string, featureId: string) {
    return this.prisma.propertyFeature.create({
      data: {
        propertyId,
        featureId,
      },
    });
  }

  async removeFeature(propertyId: string, featureId: string) {
    return this.prisma.propertyFeature.delete({
      where: {
        propertyId_featureId: {
          propertyId,
          featureId,
        },
      },
    });
  }

  async getFeatured(limit: number = 6) {
    return this.prisma.property.findMany({
      where: {
        status: PropertyStatus.AVAILABLE,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        images: true,
        features: {
          include: {
            feature: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    });
  }

  async getStats() {
    const [total, available, sold, rented] = await Promise.all([
      this.prisma.property.count(),
      this.prisma.property.count({ where: { status: PropertyStatus.AVAILABLE } }),
      this.prisma.property.count({ where: { status: PropertyStatus.SOLD } }),
      this.prisma.property.count({ where: { status: PropertyStatus.RENTED } }),
    ]);

    return {
      total,
      available,
      sold,
      rented,
    };
  }
}

