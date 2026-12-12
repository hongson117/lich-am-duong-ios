import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';

const SRC_DIR = 'art-originals/zhuangzi-details';
const DETAIL_OUT = 'assets/zhuangzi-details';
const SQUARE_OUT = 'assets/zhuangzi';
const MANIFEST_PATH = 'docs/ZHUANGZI-ARTWORK-MANIFEST.json';
const TS_OUT = 'src/data/zhuangzi-artwork.ts';
const CHAPTERS_PATH = 'src/data/zhuangzi-chapters.json';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function encodeWebpUnder(pipelineFactory, maxBytes, qualities) {
  let last = null;
  for (const q of qualities) {
    const buf = await pipelineFactory()
      .webp({ quality: q, effort: 6, smartSubsample: true })
      .toBuffer();
    last = buf;
    if (buf.length <= maxBytes) return buf;
  }
  return last;
}

async function findSourceFile(numStr) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const p = path.join(SRC_DIR, `zz-${numStr}${ext}`);
    try {
      await fs.access(p);
      return p;
    } catch {}
  }
  throw new Error(`Missing source illustration for zz-${numStr} in ${SRC_DIR}`);
}

await fs.mkdir(DETAIL_OUT, { recursive: true });
await fs.mkdir(SQUARE_OUT, { recursive: true });

const zhuangziChapters = JSON.parse(await fs.readFile(CHAPTERS_PATH, 'utf8'));
const images = [];
const tsLines = [
  "import type { ImageSource } from 'expo-image';",
  '',
  'export type ZhuangziArtEntry = {',
  '  chapter: number;',
  '  title: string;',
  '  image: number | ImageSource;',
  '  thumbnail: number | ImageSource;',
  '  detail: number | ImageSource;',
  '};',
  '',
  'export const zhuangziArtworkList: ZhuangziArtEntry[] = [',
];

let totalDetailBytes = 0;
let totalSquareBytes = 0;

for (let i = 1; i <= zhuangziChapters.length; i++) {
  const numStr = String(i).padStart(2, '0');
  const chMeta = zhuangziChapters.find((c) => c.chapter === i);
  if (!chMeta) throw new Error(`Missing chapter ${i} in ${CHAPTERS_PATH}`);
  const srcPath = await findSourceFile(numStr);
  const srcBuf = await fs.readFile(srcPath);

  const detailRel = `${DETAIL_OUT}/zz-${numStr}.webp`;
  const detailBuf = await encodeWebpUnder(
    () => sharp(srcBuf).resize(1024, 576, { fit: 'cover', position: 'centre' }),
    320_000,
    [82, 74, 66, 58, 50]
  );
  await fs.writeFile(detailRel, detailBuf);
  totalDetailBytes += detailBuf.length;

  const squareRel = `${SQUARE_OUT}/zz-${numStr}.webp`;
  const squareBuf = await encodeWebpUnder(
    () => sharp(srcBuf).resize(800, 800, { fit: 'cover', position: 'centre' }),
    260_000,
    [62, 56, 48]
  );
  await fs.writeFile(squareRel, squareBuf);
  totalSquareBytes += squareBuf.length;

  const thumbRel = `${SQUARE_OUT}/zz-${numStr}.thumb.webp`;
  const thumbBuf = await encodeWebpUnder(
    () => sharp(srcBuf).resize(160, 160, { fit: 'cover', position: 'centre' }),
    40_000,
    [55, 45, 35]
  );
  await fs.writeFile(thumbRel, thumbBuf);
  totalSquareBytes += thumbBuf.length;

  images.push({
    chapter: i,
    id: `zz-${numStr}`,
    title: chMeta.title,
    detail: detailRel,
    detailBytes: detailBuf.length,
    detailSHA256: sha256(detailBuf),
    image: squareRel,
    imageBytes: squareBuf.length,
    imageSHA256: sha256(squareBuf),
    thumbnail: thumbRel,
    thumbnailBytes: thumbBuf.length,
    thumbnailSHA256: sha256(thumbBuf),
  });

  tsLines.push(
    `  { chapter: ${i}, title: ${JSON.stringify(chMeta.title)}, image: require("../../${squareRel}"), thumbnail: require("../../${thumbRel}"), detail: require("../../${detailRel}") },`
  );
}

tsLines.push(
  '];',
  '',
  'export function zhuangziArtwork(chapter: number): ZhuangziArtEntry {',
  '  return zhuangziArtworkList[Math.max(0, Math.min(zhuangziArtworkList.length - 1, chapter - 1))];',
  '}',
  '',
  'export function zhuangziDetailArtwork(chapter: number): number | ImageSource {',
  '  return zhuangziArtwork(chapter).detail;',
  '}',
  ''
);

await fs.writeFile(TS_OUT, tsLines.join('\n'), 'utf8');
await fs.writeFile(
  MANIFEST_PATH,
  JSON.stringify(
    {
      count: images.length,
      detailBytes: totalDetailBytes,
      squareBytes: totalSquareBytes,
      totalBytes: totalDetailBytes + totalSquareBytes,
      images,
    },
    null,
    2
  ) + '\n',
  'utf8'
);

console.log(
  `Generated ${images.length} Nam Hoa Kinh WebP sets -> detail=${totalDetailBytes} B, square+thumb=${totalSquareBytes} B, total=${totalDetailBytes + totalSquareBytes} B`
);
