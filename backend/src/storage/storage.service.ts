import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { basename, join, resolve } from 'path';
import sharp from 'sharp';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

/**
 * Stores uploaded property images on disk.
 * Every image is re-encoded with sharp: this strips EXIF/GPS metadata,
 * rejects files that are not real images and keeps sizes small for mobile.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly dir: string;
  private readonly publicUrl: string;

  constructor(config: ConfigService) {
    this.dir = resolve(config.get<string>('UPLOAD_DIR') ?? 'uploads');
    this.publicUrl = config.get<string>('PUBLIC_URL') ?? '';
  }

  async onModuleInit() {
    await mkdir(this.dir, { recursive: true });
  }

  async saveImage(file: Express.Multer.File): Promise<string> {
    if (!file || !ALLOWED_MIME.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP or HEIC images are allowed');
    }
    let output: Buffer;
    try {
      output = await sharp(file.buffer, { failOn: 'error', limitInputPixels: 50_000_000 })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
    } catch {
      throw new BadRequestException('The uploaded file is not a valid image');
    }
    const name = `${randomUUID()}.webp`;
    await writeFile(join(this.dir, name), output);
    return `${this.publicUrl}/uploads/${name}`;
  }

  async deleteByUrl(url: string): Promise<void> {
    const name = basename(url);
    if (!/^[0-9a-f-]{36}\.webp$/.test(name)) return;
    try {
      await unlink(join(this.dir, name));
    } catch (err) {
      this.logger.warn(`Could not delete image ${name}: ${(err as Error).message}`);
    }
  }
}
