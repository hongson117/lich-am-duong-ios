import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
const localTranslations = JSON.parse(readFileSync('src/data/tao-translations.local.json', 'utf8')) as { chapter: number; prose: string; poetry: string }[];

test('Daily details use the same Hán Việt reader and chapter illustration', async ({ page }) => {
  await page.goto('/');
  const hero = page.getByRole('img', { name: /Minh họa Đạo Đức Kinh chương/ }).last();
  const label = await hero.getAttribute('alt');
  const chapter = Number(label!.match(/(\d+)$/)![1]);
  await page.getByRole('button', { name: /Đọc phiên âm, bản dịch & xem tranh/ }).click();
  await expect(page.getByText('PHIÊN ÂM HÁN VIỆT', { exact: true })).toBeVisible();
  expect(await page.getByTestId('chapter-phonetic').textContent()).not.toMatch(/[\u3400-\u9fff]/u);
  await expect(page.getByRole('img', { name: new RegExp(`Tranh diễn giải chương ${chapter}:`) })).toBeVisible();
  await expect(page.getByText('Chiêm nghiệm từ chương này', { exact: true })).toBeVisible();
});

test('Chapter 1 has local prose and poetry, a new three-scene WebP and attributed translation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Tĩnh tâm', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tìm chương hoặc chủ đề', exact: true }).fill('dao kha dao');
  await page.getByRole('button', { name: 'Mở chương 1: Tên gọi và Đạo', exact: true }).click();
  await expect(page.getByTestId('chapter-phonetic')).toContainText('Đạo khả đạo phi thường Đạo');
  if (localTranslations.length) {
    await expect(page.getByTestId('chapter-translation')).toHaveText(localTranslations[0].prose);
    await page.screenshot({ path: 'art-originals/private-content/screenshots/tao-chapter-1-reading.png' });
    await page.getByRole('button', { name: 'Dịch thơ', exact: true }).click();
    await expect(page.getByTestId('chapter-translation')).toHaveText(localTranslations[0].poetry);
    expect(await page.getByTestId('chapter-translation').textContent()).not.toMatch(/[\u3400-\u9fff]/u);
  } else {
    await expect(page.getByText('Bản dịch Nguyễn Văn Thọ chưa được bổ sung cho chương này.')).toBeVisible();
  }
  const picture = page.getByRole('img', { name: 'Tranh diễn giải chương 1: Tên gọi và Đạo' }).last();
  await expect(picture).toHaveAttribute('src', /\.webp/);
  await expect.poll(() => picture.evaluate(el => (el as HTMLImageElement).naturalHeight)).toBe(960);
  expect(await page.getByTestId('chapter-phonetic').textContent()).not.toMatch(/[\u3400-\u9fff]/u);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await picture.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'art-originals/private-content/screenshots/tao-chapter-1.png', fullPage: true });
  await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tìm chương hoặc chủ đề', exact: true }).fill('81');
  await page.getByRole('button', { name: 'Mở chương 81: Chân thật và cho đi', exact: true }).click();
  if (localTranslations.length) await expect(page.getByTestId('chapter-translation')).toHaveText(localTranslations[80].prose);
  const lastPicture = page.getByRole('img', { name: 'Tranh diễn giải chương 81: Chân thật và cho đi' }).last();
  await expect(lastPicture).toHaveAttribute('src', /tao-81.*\.webp/);
  await expect.poll(() => lastPicture.evaluate(el => (el as HTMLImageElement).naturalHeight)).toBe(960);
  await expect(page.getByText('Chân thật và rộng lòng cùng làm cuộc sống lớn lên.', { exact: true })).toBeVisible();
});
