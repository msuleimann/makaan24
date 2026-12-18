// Generates all icons and splash screens from scripts/icon.svg (app icon) and scripts/favicon.svg (mark):
// PWA, Apple touch, favicon, Open Graph, Android launcher (legacy + adaptive) and iOS app icon / splash.
//   node scripts/generate-icons.mjs
import sharp from 'sharp';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';

const GREEN = '#123B36';
const SAND = '#F7F6F2';
const icon = await readFile(new URL('./icon.svg', import.meta.url));
const mark = await readFile(new URL('./favicon.svg', import.meta.url));
const png = (svg, w, h = w) => sharp(svg, { density: 512 }).resize(w, h, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
const canvas = (w, h, background) => sharp({ create: { width: w, height: h, channels: 4, background } });

await mkdir('public/icons', { recursive: true });
await mkdir('resources', { recursive: true });

// Square app icon with rounded corners for the web; full square for stores (they apply their own mask).
const rounded = async (size) => {
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}"/></svg>`);
  return sharp(await png(icon, size)).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
};
await writeFile('public/icons/icon-192.png', await rounded(192));
await writeFile('public/icons/icon-512.png', await rounded(512));
await sharp(await png(icon, 512)).toFile('public/icons/maskable-512.png'); // mark sits inside the 80 % safe zone
await sharp(await png(icon, 180)).flatten({ background: GREEN }).toFile('public/icons/apple-touch-icon.png');
await writeFile('public/favicon.svg', mark);
await sharp(await png(icon, 1024)).flatten({ background: GREEN }).toFile('resources/icon.png');

// Splash and Open Graph: the mark on the warm canvas.
const markOn = async (w, h, markH, bg = SAND) => canvas(w, h, bg).composite([{ input: await png(mark, Math.round(markH * 0.88), markH), gravity: 'center' }]).png();
await (await markOn(2732, 2732, 520)).toFile('resources/splash.png');
await (await markOn(1200, 630, 300)).toFile('public/icons/og-image.png');

// Android launcher icons (only when the native project exists).
const res = 'android/app/src/main/res';
if (existsSync(res)) {
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, f] of Object.entries(dens)) {
    const legacy = Math.round(48 * f);
    const adaptive = Math.round(108 * f);
    await sharp(await rounded(legacy)).toFile(`${res}/mipmap-${d}/ic_launcher.png`);
    const circle = Buffer.from(`<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`);
    await sharp(await png(icon, legacy)).composite([{ input: circle, blend: 'dest-in' }]).toFile(`${res}/mipmap-${d}/ic_launcher_round.png`);
    // Adaptive: transparent foreground (mark in the 66 % safe zone) on a solid green background.
    const fg = await sharp(await png(icon, adaptive)).png().toBuffer();
    await sharp(fg).toFile(`${res}/mipmap-${d}/ic_launcher_foreground.png`);
    await canvas(adaptive, adaptive, GREEN).png().toFile(`${res}/mipmap-${d}/ic_launcher_background.png`);
  }
  for (const dir of ['drawable', 'drawable-night']) {
    if (existsSync(`${res}/${dir}/splash.png`)) await (await markOn(480, 800, 140, dir.includes('night') ? '#141816' : SAND)).toFile(`${res}/${dir}/splash.png`);
  }
}

// iOS app icon (1024, no alpha) and splash images.
const ios = 'ios/App/App/Assets.xcassets';
if (existsSync(ios)) {
  await sharp(await png(icon, 1024)).flatten({ background: GREEN }).toFile(`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`);
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    if (existsSync(`${ios}/Splash.imageset/${f}`)) await (await markOn(2732, 2732, 520)).toFile(`${ios}/Splash.imageset/${f}`);
  }
}
console.log('Icons generated');
