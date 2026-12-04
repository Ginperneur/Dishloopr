// Regenerates the native app icon and splash images from the current logo.
// Usage from the repo root: node scripts/native-assets.mjs
// Icon: the pin mark (left part of the wordmark) on white. Splash: the wordmark on the
// site background. Every existing file keeps its size, so no Xcode or Gradle edits.
import { readdirSync, existsSync, renameSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();
const WORDMARK = path.join(root, 'src/assets/dishloopr-logo-wordmark.png');
const SPLASH_BG = '#F7F4F1';
const ICON_BG = '#FFFFFF';

// The pin is the first run of non-transparent columns in the wordmark.
async function pinMark() {
  const { data, info } = await sharp(WORDMARK).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const filled = (x) => { for (let y = 0; y < info.height; y++) if (data[(y * info.width + x) * 4 + 3] > 16) return true; return false; };
  let left = 0; while (!filled(left)) left++;
  let right = left; while (right < info.width && filled(right)) right++;
  const cut = await sharp(WORDMARK).extract({ left, top: 0, width: right - left, height: info.height }).png().toBuffer();
  return sharp(cut).trim().png().toBuffer();
}

async function write(file, width, height, background, layer, share) {
  const fit = Math.round(Math.min(width, height) * share);
  const input = await sharp(layer).resize({ width: fit, height: fit, fit: 'inside' }).png().toBuffer();
  const channels = background ? 3 : 4;
  let img = sharp({ create: { width, height, channels, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input, gravity: 'center' }]);
  // The App Store rejects icons with an alpha channel; opaque images drop it.
  if (background) img = sharp(await img.png().toBuffer()).removeAlpha();
  await img.png().toFile(`${file}.tmp.png`);
  renameSync(`${file}.tmp.png`, file);
  console.log(path.relative(root, file), `${width}x${height}`);
}

const size = async (file) => { const m = await sharp(file).metadata(); return [m.width, m.height]; };
const pin = await pinMark();
const wordmark = await sharp(WORDMARK).png().toBuffer();

// iOS icon (no alpha allowed) and splash.
const ios = path.join(root, 'ios/App/App/Assets.xcassets');
for (const f of readdirSync(path.join(ios, 'AppIcon.appiconset')).filter((f) => f.endsWith('.png'))) {
  const file = path.join(ios, 'AppIcon.appiconset', f); const [w, h] = await size(file);
  await write(file, w, h, ICON_BG, pin, 0.68);
}
for (const f of readdirSync(path.join(ios, 'Splash.imageset')).filter((f) => f.endsWith('.png'))) {
  const file = path.join(ios, 'Splash.imageset', f); const [w, h] = await size(file);
  await write(file, w, h, SPLASH_BG, wordmark, 0.26);
}

// Android launcher icons, adaptive foreground (pin inside the 66% safe zone) and splash.
const res = path.join(root, 'android/app/src/main/res');
for (const d of readdirSync(res)) {
  const dir = path.join(res, d);
  for (const [name, bg, share] of [['ic_launcher.png', ICON_BG, 0.68], ['ic_launcher_round.png', ICON_BG, 0.6], ['ic_launcher_foreground.png', null, 0.45], ['splash.png', SPLASH_BG, 0.45]]) {
    const file = path.join(dir, name);
    if (!existsSync(file)) continue;
    const [w, h] = await size(file);
    await write(file, w, h, bg, name === 'splash.png' ? wordmark : pin, name === 'splash.png' && w < h ? 0.7 : share);
  }
}
