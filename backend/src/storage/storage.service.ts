import { BadRequestException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { access, mkdir, readdir, rename, stat, unlink, writeFile } from 'fs/promises';
import { join, resolve } from 'path';
import sharp from 'sharp';
import { hmac, safeEqual } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const KEY_RE = /^[0-9a-f-]{36}\.webp$/;
/** Smaller copies served on request (?w=): cards, phones and data-saver mode. Fixed sizes only. */
export const IMAGE_WIDTHS = [480, 960] as const;
const variantName = (key: string, w: number) => key.replace(/\.webp$/, `.w${w}.webp`);
const MAX_INPUT_PIXELS = 40_000_000;
const MIN_SIDE = 200;
const MAX_CONCURRENT = 2;

sharp.cache(false);
sharp.concurrency(1);

export interface StoredImage {
  storageKey: string;
  width: number;
  height: number;
  bytes: number;
}

/**
 * Stores listing photos on disk under random names. Every image is decoded and re-encoded to WebP
 * (strips EXIF/GPS and rejects anything that is not a real image) with pixel, size and concurrency limits.
 * Files are never served statically; the media endpoint checks access first.
 */
@Injectable()
export class StorageService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StorageService.name);
  private readonly dir: string;
  private readonly publicUrl: string;
  private readonly signingKey: string;
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  private timer?: NodeJS.Timeout;

  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    this.dir = resolve(config.get<string>('UPLOAD_DIR') ?? 'uploads');
    this.publicUrl = config.getOrThrow<string>('PUBLIC_URL');
    this.signingKey = config.getOrThrow<string>('MEDIA_SIGNING_KEY');
  }

  async onModuleInit() {
    await mkdir(this.dir, { recursive: true });
    if (process.env.APP_ENV !== 'test') {
      this.timer = setInterval(() => this.cleanupOrphans().catch(() => {}), 6 * 3600_000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async acquire() {
    if (this.active >= MAX_CONCURRENT) await new Promise<void>((r) => this.waiting.push(r));
    this.active++;
  }

  private release() {
    this.active--;
    this.waiting.shift()?.();
  }

  async saveImage(file: Express.Multer.File): Promise<StoredImage> {
    if (!file || !ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP or HEIC images are allowed');
    }
    await this.acquire();
    try {
      let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
      try {
        meta = await sharp(file.buffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
      } catch {
        throw new BadRequestException('The uploaded file is not a valid image');
      }
      if (!meta.width || !meta.height || meta.width < MIN_SIDE || meta.height < MIN_SIDE) {
        throw new BadRequestException(`Images must be at least ${MIN_SIDE}×${MIN_SIDE} pixels`);
      }
      const { data, info } = await sharp(file.buffer, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS, animated: false })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer({ resolveWithObject: true })
        .catch(() => {
          throw new BadRequestException('The uploaded file is not a valid image');
        });
      const storageKey = `${randomUUID()}.webp`;
      await writeFile(join(this.dir, storageKey), data, { mode: 0o640 });
      return { storageKey, width: info.width, height: info.height, bytes: info.size };
    } finally {
      this.release();
    }
  }

  path(storageKey: string) {
    if (!KEY_RE.test(storageKey)) throw new BadRequestException('Invalid file');
    return join(this.dir, storageKey);
  }

  /**
   * Path of a smaller copy (480 or 960 px wide), created on first request and kept next to the original.
   * Other widths, or a failure, fall back to the original.
   */
  async variantPath(storageKey: string, width?: number) {
    const original = this.path(storageKey);
    if (!width || !(IMAGE_WIDTHS as readonly number[]).includes(width)) return original;
    const target = join(this.dir, variantName(storageKey, width));
    if (await access(target).then(() => true, () => false)) return target;
    await this.acquire();
    try {
      const tmp = `${target}.${randomUUID()}.tmp`;
      const data = await sharp(original, { limitInputPixels: MAX_INPUT_PIXELS })
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: width <= 480 ? 68 : 74 })
        .toBuffer();
      await writeFile(tmp, data, { mode: 0o640 });
      await rename(tmp, target);
      return target;
    } catch {
      return original;
    } finally {
      this.release();
    }
  }

  async delete(storageKey: string): Promise<void> {
    if (!KEY_RE.test(storageKey)) return;
    for (const name of [storageKey, ...IMAGE_WIDTHS.map((w) => variantName(storageKey, w))]) {
      try {
        await unlink(join(this.dir, name));
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') this.logger.warn(`Could not delete ${name}`);
      }
    }
  }

  /** Public URL for published listings (cacheable). */
  publicImageUrl(storageKey: string) {
    return `${this.publicUrl}/api/media/${storageKey}`;
  }

  /** Signed, time-limited URL for images of unpublished listings (owner/staff only). */
  signedImageUrl(storageKey: string, ttlSeconds = 3600) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    return `${this.publicUrl}/api/media/${storageKey}?exp=${exp}&sig=${hmac(this.signingKey, `${storageKey}:${exp}`)}`;
  }

  verifySignature(storageKey: string, exp?: string, sig?: string) {
    if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
    return safeEqual(hmac(this.signingKey, `${storageKey}:${exp}`), sig);
  }

  /** Bytes used by all images of a user (for the per-account storage quota). */
  async usedBytes(userId: string) {
    const agg = await this.prisma.propertyImage.aggregate({ where: { property: { userId } }, _sum: { bytes: true } });
    return agg._sum.bytes ?? 0;
  }

  /** Deletes files that are not referenced by any image record (e.g. after crashes). Grace period 1 hour. */
  async cleanupOrphans() {
    const files = (await readdir(this.dir)).filter((f) => KEY_RE.test(f));
    if (!files.length) return 0;
    const known = new Set(
      (await this.prisma.propertyImage.findMany({ where: { storageKey: { in: files } }, select: { storageKey: true } })).map((i) => i.storageKey),
    );
    let removed = 0;
    for (const f of files) {
      if (known.has(f)) continue;
      const s = await stat(join(this.dir, f)).catch(() => null);
      if (s && Date.now() - s.mtimeMs > 3600_000) {
        await this.delete(f);
        removed++;
      }
    }
    if (removed) this.logger.log(`Removed ${removed} orphaned image file(s)`);
    return removed;
  }
}
