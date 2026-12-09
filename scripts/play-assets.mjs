// Google Play store images from the current logo and the App Store screenshots.
// Usage from the repo root: node scripts/play-assets.mjs  (output in docs/google-play/)
// - icon-512.png: the app icon (pin on white), 512x512, as Play requires.
// - feature-graphic.png: 1024x500, wordmark and tagline on the site background.
// - screenshots/: the iPhone screenshots without the iOS status bar and home indicator,
//   so they read as Android and meet Play's 2:1 maximum (1206x2412).
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const out = path.join(root, 'docs/google-play');
mkdirSync(path.join(out, 'screenshots'), { recursive: true });

await sharp(path.join(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'))
  .resize(512, 512).removeAlpha().png().toFile(path.join(out, 'icon-512.png'));

const wordmark = await sharp(path.join(root, 'src/assets/dishloopr-logo-wordmark.png'))
  .resize({ width: 620 }).png().toBuffer();
const tagline = Buffer.from(`<svg width="1024" height="80" xmlns="http://www.w3.org/2000/svg">
  <text x="512" y="52" text-anchor="middle" font-family="Helvetica Neue, Helvetica, Arial, sans-serif"
    font-size="40" font-weight="600" fill="#1F2937">Zoek restaurants op het gerecht</text></svg>`);
await sharp({ create: { width: 1024, height: 500, channels: 3, background: '#F7F4F1' } })
  .composite([
    { input: wordmark, top: 120, left: Math.round((1024 - 620) / 2) },
    { input: tagline, top: 330, left: 0 },
  ])
  .flatten({ background: '#F7F4F1' }).removeAlpha().png().toFile(path.join(out, 'feature-graphic.png'));

// iPhone 1206x2622: status bar and Dynamic Island in the top 168 px, home indicator at the bottom.
const shots = path.join(root, 'docs/app-store/screenshots');
for (const file of readdirSync(shots).filter((f) => f.endsWith('.png'))) {
  await sharp(path.join(shots, file))
    .extract({ left: 0, top: 168, width: 1206, height: 2412 })
    .removeAlpha().png().toFile(path.join(out, 'screenshots', file));
}
console.log('docs/google-play: icon-512.png, feature-graphic.png, screenshots/');
