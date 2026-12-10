import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import sharp from 'sharp';
const manifest = JSON.parse(await fs.readFile('docs/ARTWORK-MANIFEST.json', 'utf8'));
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
let bytes = 0;
for (const [kind, count, maxEdge] of [['tao', 81, 800], ['village', 31, 768]]) {
  const entries = manifest.images.filter(x => x.kind === kind);
  if (entries.length !== count || new Set(entries.map(x => x.sha256)).size !== count) throw new Error('Wrong count or duplicate images: ' + kind);
  for (let i = 1; i <= count; i++) {
    const id = kind + '-' + String(i).padStart(2, '0'), art = entries.find(x => x.id === id);
    if (!art) throw new Error('Missing ' + id);
    const data = await fs.readFile(art.image), meta = await sharp(data).metadata();
    if (digest(data) !== art.sha256 || meta.format !== 'webp' || Math.max(meta.width, meta.height) > maxEdge) throw new Error('Invalid optimized image: ' + id);
    bytes += data.length;
    if (kind === 'tao') {
      const thumb = await fs.readFile(art.thumbnail), tm = await sharp(thumb).metadata();
      if (digest(thumb) !== art.thumbnailSHA256 || tm.format !== 'webp' || tm.width > 160 || tm.height > 160) throw new Error('Invalid thumbnail: ' + id);
      bytes += thumb.length;
    } else if (art.thumbnail) throw new Error('Unused village thumbnail must not be shipped: ' + id);
  }
}
if (bytes > 14_000_000) throw new Error('Calendar and tab artwork exceeds 14 MB: ' + bytes);
const detail = JSON.parse(await fs.readFile('docs/TAO-DETAIL-ARTWORK.json', 'utf8'));
if (detail.images.length !== 81 || new Set(detail.images.map(x => x.sha256)).size !== 81) throw new Error('Need 81 unique detailed chapter images');
let detailBytes = 0;
for (let i = 0; i < 81; i++) {
  const item = detail.images[i], data = await fs.readFile(item.image), meta = await sharp(data).metadata();
  if (item.chapter !== i + 1 || digest(data) !== item.sha256 || meta.format !== 'webp' || meta.width !== 1024 || meta.height !== 576 || data.length > 320_000) throw new Error('Invalid detailed illustration ' + item.chapter);
  detailBytes += data.length;
}
if (detailBytes > 16_000_000 || detailBytes !== detail.bytes) throw new Error('Detailed art size budget or manifest mismatch: ' + detailBytes);
bytes += detailBytes;
const logo = await fs.readFile(manifest.runtimeLogo.image);
if (digest(logo) !== manifest.runtimeLogo.sha256 || (await sharp(logo).metadata()).format !== 'webp') throw new Error('Invalid runtime logo');
for (const native of manifest.nativeImages) {
  const data = await fs.readFile(native.image);
  if (digest(data) !== native.sha256) throw new Error('Invalid native image ' + native.image);
}

// Validate 22 Nam Hoa Kinh (Zhuangzi) WebP artworks
const zzManifest = JSON.parse(await fs.readFile('docs/ZHUANGZI-ARTWORK-MANIFEST.json', 'utf8'));
if (zzManifest.count !== 22 || !Array.isArray(zzManifest.images) || zzManifest.images.length !== 22 || new Set(zzManifest.images.map(x => x.detailSHA256)).size !== 22) {
  throw new Error('Need 22 unique Nam Hoa Kinh artworks');
}
let zzBytes = 0;
for (let i = 0; i < 22; i++) {
  const item = zzManifest.images[i];
  if (item.chapter !== i + 1) throw new Error('Wrong chapter ordering in Zhuangzi manifest: ' + item.chapter);
  const dBuf = await fs.readFile(item.detail), dMeta = await sharp(dBuf).metadata();
  if (digest(dBuf) !== item.detailSHA256 || dMeta.format !== 'webp' || dMeta.width !== 1024 || dMeta.height !== 576 || dBuf.length > 320_000) {
    throw new Error('Invalid Zhuangzi detail WebP: ' + item.id);
  }
  const sBuf = await fs.readFile(item.image), sMeta = await sharp(sBuf).metadata();
  if (digest(sBuf) !== item.imageSHA256 || sMeta.format !== 'webp' || Math.max(sMeta.width, sMeta.height) > 800) {
    throw new Error('Invalid Zhuangzi square WebP: ' + item.id);
  }
  const tBuf = await fs.readFile(item.thumbnail), tMeta = await sharp(tBuf).metadata();
  if (digest(tBuf) !== item.thumbnailSHA256 || tMeta.format !== 'webp' || tMeta.width > 160 || tMeta.height > 160) {
    throw new Error('Invalid Zhuangzi thumbnail WebP: ' + item.id);
  }
  zzBytes += dBuf.length + sBuf.length + tBuf.length;
}
if (zzBytes !== zzManifest.totalBytes || zzBytes > 12_000_000) {
  throw new Error('Zhuangzi artwork size budget or manifest mismatch: ' + zzBytes);
}
bytes += zzBytes;
console.log('Verified 112 Tao/village + 81 Tao details + 22 Nam Hoa Kinh (66 WebPs) & native assets; total bytes: ' + bytes);
