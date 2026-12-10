import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

async function generateAdaptiveIcon() {
  const iconSize = 664;
  const radius = 140;
  const canvasSize = 1024;
  const offset = Math.round((canvasSize - iconSize) / 2); // 180

  const maskSvg = Buffer.from(
    `<svg width="${iconSize}" height="${iconSize}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${iconSize}" height="${iconSize}" rx="${radius}" ry="${radius}" fill="#ffffff"/>` +
      `</svg>`
  );

  const roundedIcon = await sharp(path.join(root, 'assets/app-icon.png'))
    .resize(iconSize, iconSize, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const outPath = path.join(root, 'assets/android-adaptive-foreground.png');
  await sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: roundedIcon, left: offset, top: offset }])
    .png({ compressionLevel: 9 })
    .toFile(outPath);

  console.log('Generated', outPath);
}

async function generatePlayStoreGraphics() {
  const storeDir = path.join(root, 'google-play/store-assets');
  await ensureDir(storeDir);

  const icon512Path = path.join(storeDir, 'play-store-icon-512x512.png');
  await sharp(path.join(root, 'assets/app-icon.png'))
    .resize(512, 512, { fit: 'cover' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(icon512Path);
  console.log('Generated', icon512Path);

  const badgeSize = 264;
  const badgeRadius = 54;
  const badgeMask = Buffer.from(
    `<svg width="${badgeSize}" height="${badgeSize}" xmlns="http://www.w3.org/2000/svg">` +
      `<rect x="0" y="0" width="${badgeSize}" height="${badgeSize}" rx="${badgeRadius}" ry="${badgeRadius}" fill="#ffffff"/>` +
      `</svg>`
  );
  const badge = await sharp(path.join(root, 'assets/app-icon.png'))
    .resize(badgeSize, badgeSize, { fit: 'cover' })
    .ensureAlpha()
    .composite([{ input: badgeMask, blend: 'dest-in' }])
    .png()
    .toBuffer();

  const overlaySvg = Buffer.from(`
    <svg width="1024" height="500" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#173E34" stop-opacity="0.93"/>
          <stop offset="55%" stop-color="#173E34" stop-opacity="0.82"/>
          <stop offset="100%" stop-color="#173E34" stop-opacity="0.58"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="1024" height="500" fill="url(#bgGrad)"/>
      <rect x="52" y="110" width="280" height="280" rx="60" ry="60" fill="#F6EBD4" fill-opacity="0.22"/>
      <text x="366" y="184" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2.2" fill="#E7C87D">NẾP VIỆT · LÃO TRANG TRONG TỪNG NGÀY</text>
      <text x="364" y="246" font-family="Segoe UI, Arial, sans-serif" font-size="38" font-weight="700" fill="#FAF7EF">Lịch Âm Dương 2027 – Đạo Gia</text>
      <text x="366" y="294" font-family="Segoe UI, Arial, sans-serif" font-size="21.5" font-weight="500" fill="#E2EDE5">Lịch Việt · Sổ ngày giỗ · Đạo Đức Kinh &amp; Nam Hoa Kinh</text>
      <rect x="366" y="330" width="596" height="44" rx="22" ry="22" fill="#2E6B50" fill-opacity="0.88" stroke="#9DC3AE" stroke-opacity="0.45" stroke-width="1"/>
      <text x="664" y="358" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="16.5" font-weight="600" fill="#FAF7EF">Âm lịch 1900–2100  •  Giọng Nam Minh – Thục Đoan  •  Sách EPUB</text>
    </svg>
  `);

  const featurePath = path.join(storeDir, 'play-store-feature-graphic-1024x500.png');
  await sharp(path.join(root, 'assets/village/village-01.webp'))
    .resize(1024, 500, { fit: 'cover', position: 'center' })
    .composite([
      { input: overlaySvg, left: 0, top: 0 },
      { input: badge, left: 60, top: 118 },
    ])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(featurePath);
  console.log('Generated', featurePath);
}

async function recomputeDetailManifest() {
  const manifestPath = path.join(root, 'docs/TAO-DETAIL-ARTWORK.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  let totalBytes = 0;

  for (let i = 0; i < manifest.images.length; i++) {
    const item = manifest.images[i];
    const filePath = path.join(root, item.image);
    const data = await fs.readFile(filePath);
    const meta = await sharp(data).metadata();
    const sha256 = crypto.createHash('sha256').update(data).digest('hex');

    item.width = meta.width;
    item.height = meta.height;
    item.bytes = data.length;
    item.sha256 = sha256;
    item.format = meta.format ?? 'webp';
    totalBytes += data.length;
  }

  manifest.width = 1024;
  manifest.height = 576;
  manifest.bytes = totalBytes;
  manifest.layout = 'single 16:9 panoramic illustration for every chapter';

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Updated docs/TAO-DETAIL-ARTWORK.json (${manifest.images.length} images, ${totalBytes} bytes)`);
}

await generateAdaptiveIcon();
await generatePlayStoreGraphics();
await recomputeDetailManifest();
