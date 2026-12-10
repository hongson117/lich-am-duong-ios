import { test, expect } from '@playwright/test';

test('Every one of 81 chapters opens its own complete three-scene WebP', async ({ page }) => {
  test.setTimeout(150000);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Tĩnh tâm', exact: true }).click();
  for (let chapter = 1; chapter <= 81; chapter++) {
    await page.getByRole('textbox', { name: 'Tìm chương hoặc chủ đề', exact: true }).fill(String(chapter));
    await page.getByRole('button', { name: new RegExp(`^Mở chương ${chapter}:`) }).click();
    const image = page.getByRole('img', { name: new RegExp(`^Tranh diễn giải chương ${chapter}:`) }).last();
    await expect(image).toHaveAttribute('src', new RegExp(`tao-${String(chapter).padStart(2, '0')}\\..*\\.webp`));
    await expect.poll(() => image.evaluate(el => {
      const img = el as HTMLImageElement;
      return img.complete && img.naturalWidth === 640 && img.naturalHeight === 960;
    })).toBe(true);
    await expect(page.getByText('HIỂU CHƯƠNG QUA TRANH', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Đóng', exact: true }).click();
  }
});
