import { Controller, Get, NotFoundException, Param, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';

/**
 * Serves listing photos. Images of published listings are public and cacheable;
 * all other images require a valid signed URL (issued only to the owner or staff).
 */
@ApiTags('Media')
@SkipThrottle()
@Controller('media')
export class MediaController {
  constructor(private readonly prisma: PrismaService, private readonly storage: StorageService) {}

  @Get(':key')
  async get(
    @Param('key') key: string,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('w') w: string | undefined,
    @Res() res: Response,
  ) {
    if (!/^[0-9a-f-]{36}\.webp$/.test(key)) throw new NotFoundException();
    const image = await this.prisma.propertyImage.findUnique({ where: { storageKey: key }, select: { property: { select: { status: true } } } });
    if (!image) throw new NotFoundException();
    const isPublic = image.property.status === 'PUBLISHED';
    if (!isPublic && !this.storage.verifySignature(key, exp, sig)) throw new NotFoundException();
    res.setHeader('Cache-Control', isPublic ? 'public, max-age=3600' : 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.type('image/webp');
    // ?w=480|960 serves a smaller copy (same access rules); any other value serves the original.
    const file = await this.storage.variantPath(key, w ? Number(w) : undefined);
    res.sendFile(file, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  }
}
