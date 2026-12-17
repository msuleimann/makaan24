// Generates PWA, Apple and Capacitor source icons from scripts/icon.svg.
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'fs/promises';

const svg = await readFile(new URL('./icon.svg', import.meta.url));
await mkdir('public/icons', { recursive: true });
await mkdir('resources', { recursive: true });

const out = async (size, file, { padding = 0, radius = 0 } = {}) => {
  const inner = Math.round(size * (1 - padding * 2));
  let img = sharp(svg).resize(inner, inner);
  if (radius) {
    const mask = Buffer.from(`<svg width="${inner}" height="${inner}"><rect width="${inner}" height="${inner}" rx="${radius * inner}" ry="${radius * inner}"/></svg>`);
    img = img.composite([{ input: mask, blend: 'dest-in' }]);
  }
  const buf = await img.png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: padding ? '#163fdc' : { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: buf, gravity: 'center' }])
    .png()
    .toFile(file);
};

await out(192, 'public/icons/icon-192.png', { radius: 0.22 });
await out(512, 'public/icons/icon-512.png', { radius: 0.22 });
await out(512, 'public/icons/maskable-512.png', { padding: 0.1 });
await out(180, 'public/icons/apple-touch-icon.png');
await out(1024, 'resources/icon.png');
await sharp({ create: { width: 2732, height: 2732, channels: 4, background: '#1d52f0' } })
  .composite([{ input: await sharp(svg).resize(600, 600).png().toBuffer(), gravity: 'center' }])
  .png()
  .toFile('resources/splash.png');
await sharp({ create: { width: 1200, height: 630, channels: 4, background: '#1d52f0' } })
  .composite([{ input: await sharp(svg).resize(300, 300).png().toBuffer(), gravity: 'center' }])
  .png()
  .toFile('public/icons/og-image.png');
await writeFile('public/favicon.svg', svg);
console.log('Icons generated');
