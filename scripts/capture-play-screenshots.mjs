import { execSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const root = process.cwd();
const webDir = path.join(root, 'build/web-preview');
const gpScreensDir = path.join(root, 'google-play/store-assets/screenshots');
const apkScreensDir = path.join('D:/APK/LichAmDuong/APK/store-assets/screenshots');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function startStaticServer(dirPath) {
  return new Promise((resolvePromise, reject) => {
    const server = http.createServer((req, res) => {
      let pathname = '/';
      try {
        pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      } catch {
        res.writeHead(400).end();
        return;
      }
      let file = path.resolve(dirPath, '.' + pathname);
      if (file !== dirPath && !file.startsWith(dirPath + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      if (existsSync(file) && statSync(file).isDirectory()) {
        file = path.join(file, 'index.html');
      }
      if (!existsSync(file)) {
        file = path.join(dirPath, 'index.html');
      }
      try {
        const ext = path.extname(file).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        res.end(readFileSync(file));
      } catch {
        res.writeHead(404).end('Not found');
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolvePromise({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForImagesAndPaint(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const imgs = Array.from(document.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        return new Promise((res) => {
          const timer = setTimeout(res, 4000);
          img.addEventListener('load', () => { clearTimeout(timer); res(); }, { once: true });
          img.addEventListener('error', () => { clearTimeout(timer); res(); }, { once: true });
        });
      })
    );
  });
  await page.waitForTimeout(450);
}

async function saveScreenshot(page, outPath, targetWidth, targetHeight) {
  const rawBuf = await page.screenshot({ type: 'png' });
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await sharp(rawBuf)
    .resize(targetWidth, targetHeight, { fit: 'fill' })
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toFile(outPath);
  const meta = await sharp(outPath).metadata();
  const stat = await fs.stat(outPath);
  if (meta.width !== targetWidth || meta.height !== targetHeight || meta.channels !== 3) {
    throw new Error(`Invalid PNG metadata for ${outPath}: ${JSON.stringify(meta)}`);
  }
  console.log(`Captured ${path.relative(root, outPath)} -> ${meta.width}x${meta.height} RGB (${stat.size} B)`);
}

const PROFILES = [
  {
    key: 'phone',
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 3,
    targetWidth: 1080,
    targetHeight: 2400,
    isMobile: true,
    hasTouch: true,
  },
  {
    key: 'tablet-7inch',
    viewport: { width: 600, height: 1066 },
    deviceScaleFactor: 2,
    targetWidth: 1080,
    targetHeight: 1920,
    isMobile: true,
    hasTouch: true,
  },
  {
    key: 'tablet-10inch',
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 2,
    targetWidth: 2560,
    targetHeight: 1440,
    isMobile: false,
    hasTouch: true,
  },
];

async function run() {
  await fs.rm(webDir, { recursive: true, force: true });
  console.log('Exporting web preview bundle to build/web-preview...');
  execSync('npx expo export --platform web --output-dir build/web-preview', { stdio: 'inherit' });

  const { server, baseUrl } = await startStaticServer(webDir);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });

  try {
    for (const profile of PROFILES) {
      console.log(`\n=== Capturing profile: ${profile.key} (${profile.targetWidth}x${profile.targetHeight}) ===`);
      const context = await browser.newContext({
        viewport: profile.viewport,
        deviceScaleFactor: profile.deviceScaleFactor,
        isMobile: profile.isMobile,
        hasTouch: profile.hasTouch,
      });
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date('2026-12-10T02:30:00Z'));
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.getByText('Chào ngày mới.').waitFor({ state: 'visible', timeout: 20000 });
      await waitForImagesAndPaint(page);

      const outDir = path.join(gpScreensDir, profile.key);

      // 1. Home
      await saveScreenshot(page, path.join(outDir, '01-hom-nay.png'), profile.targetWidth, profile.targetHeight);

      // 2. Month Calendar
      await page.getByRole('tab', { name: 'Lịch tháng', exact: true }).click();
      await page.getByText('Tháng 12, 2026', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
      await waitForImagesAndPaint(page);
      await saveScreenshot(page, path.join(outDir, '02-lich-thang.png'), profile.targetWidth, profile.targetHeight);

      // 3. Memorials (add one realistic family record so screen looks full & clear)
      await page.getByRole('tab', { name: 'Ngày giỗ', exact: true }).click();
      await page.getByRole('button', { name: 'Thêm ngày giỗ', exact: true }).click();
      await page.getByRole('textbox', { name: 'Tên người thân', exact: true }).fill('Ông nội');
      await page.getByRole('textbox', { name: 'Ngày âm lịch', exact: true }).fill('15');
      await page.getByRole('textbox', { name: 'Tháng âm lịch', exact: true }).fill('8');
      await page.getByRole('textbox', { name: 'Ghi chú', exact: true }).fill('Cúng giỗ tại nhà cùng con cháu.');
      await page.getByRole('button', { name: 'Lưu ngày giỗ', exact: true }).click();
      await page.getByText('Ông nội', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
      await waitForImagesAndPaint(page);
      await saveScreenshot(page, path.join(outDir, '03-ngay-gio.png'), profile.targetWidth, profile.targetHeight);

      // 4. Mindfulness -> Nam Hoa Kinh (shows new 22-chapter layout + 2-column grid on 10-inch)
      await page.getByRole('tab', { name: 'Tĩnh tâm', exact: true }).click();
      await page.getByTestId('book-tab-zhuangzi').click();
      await page.getByTestId('zhuangzi-card-1').waitFor({ state: 'visible', timeout: 10000 });
      await waitForImagesAndPaint(page);
      await saveScreenshot(page, path.join(outDir, '04-tinh-tam-nam-hoa-kinh.png'), profile.targetWidth, profile.targetHeight);

      // 5. Chapter detail + Nam Minh / Thuc Doan reader
      await page.getByTestId('zhuangzi-card-1').click();
      await page.getByText('TIÊU DAO DU', { exact: false }).first().waitFor({ state: 'visible', timeout: 10000 });
      await waitForImagesAndPaint(page);
      await saveScreenshot(page, path.join(outDir, '05-chi-tiet-giong-doc.png'), profile.targetWidth, profile.targetHeight);
      await page.getByRole('button', { name: 'Đóng', exact: true }).click();
      await page.waitForTimeout(300);

      // 6. Explore / Utilities
      await page.getByRole('tab', { name: 'Tiện ích', exact: true }).click();
      await page.getByText('Tiện ích của bạn.', { exact: true }).waitFor({ state: 'visible', timeout: 10000 });
      await waitForImagesAndPaint(page);
      await saveScreenshot(page, path.join(outDir, '06-tien-ich.png'), profile.targetWidth, profile.targetHeight);

      await context.close();
    }

    // Remove stale top-level v1.0.1 screenshots in google-play/store-assets/screenshots/
    const existingTop = await fs.readdir(gpScreensDir, { withFileTypes: true });
    for (const ent of existingTop) {
      if (ent.isFile() && ent.name.endsWith('.png')) {
        await fs.unlink(path.join(gpScreensDir, ent.name));
      }
    }
    // Copy fresh phone screenshots to root screenshots/ as well for convenience
    const phoneFiles = await fs.readdir(path.join(gpScreensDir, 'phone'));
    for (const f of phoneFiles) {
      await fs.copyFile(path.join(gpScreensDir, 'phone', f), path.join(gpScreensDir, f));
    }

    // Mirror entire screenshots/ directory to D:\APK\LichAmDuong\APK\store-assets\screenshots
    await fs.rm(apkScreensDir, { recursive: true, force: true });
    await fs.cp(gpScreensDir, apkScreensDir, { recursive: true });
    console.log('\nMirrored all screenshots to', apkScreensDir);
  } finally {
    await browser.close();
    server.close();
    await fs.rm(webDir, { recursive: true, force: true });
  }
}

await run();
