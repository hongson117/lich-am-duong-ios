import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRemoteAdsConfig } from '../src/lib/remoteAds';

test('parseRemoteAdsConfig splits HERO_SLIDE and preroll and validates https URLs', () => {
  const parsed = parseRemoteAdsConfig({
    enabled: true,
    min_display_sec: 4,
    items: [
      {
        id: 'hero-1',
        image_url: 'https://torrplayer-ads.liensonoptic-vn.workers.dev/img/h1.webp',
        title: 'Liên Sơn Optical — Ray-Ban',
        subtitle: 'www.liensonoptic.vn',
        qr_url: 'https://www.liensonoptic.vn',
        qr_label: 'HERO_SLIDE',
      },
      {
        id: 'preroll-1',
        image_url: 'https://torrplayer-ads.liensonoptic-vn.workers.dev/img/p1.webp',
        title: 'Tròng Nikon',
        subtitle: 'Chính hãng',
        qr_url: 'https://www.liensonoptic.vn',
        qr_label: 'Quét QR tròng Nikon',
      },
      {
        id: 'bad-http',
        image_url: 'http://insecure.example.com/ad.webp',
        title: 'Insecure image',
        qr_url: 'https://www.liensonoptic.vn',
        qr_label: 'HERO_SLIDE',
      },
      {
        id: 'bad-click',
        image_url: 'https://torrplayer-ads.liensonoptic-vn.workers.dev/img/h2.webp',
        title: 'Bad link sanitized',
        qr_url: 'javascript:alert(1)',
        qr_label: 'HERO_SLIDE',
      },
    ],
  });

  assert.equal(parsed.minDisplaySec, 4);
  assert.equal(parsed.hero.length, 2);
  assert.equal(parsed.preroll.length, 1);
  assert.equal(parsed.hero[0].id, 'hero-1');
  assert.equal(parsed.hero[1].qr_url, '');
  assert.equal(parsed.preroll[0].id, 'preroll-1');
});

test('parseRemoteAdsConfig returns empty lists when disabled or malformed', () => {
  assert.deepEqual(parseRemoteAdsConfig(null), { hero: [], preroll: [], minDisplaySec: 0 });
  assert.deepEqual(
    parseRemoteAdsConfig({
      enabled: false,
      items: [
        {
          id: 'h1',
          image_url: 'https://torrplayer-ads.liensonoptic-vn.workers.dev/img/h1.webp',
          qr_label: 'HERO_SLIDE',
        },
      ],
    }),
    { hero: [], preroll: [], minDisplaySec: 0 }
  );
  assert.deepEqual(parseRemoteAdsConfig({ enabled: true, items: 'not-array' }), {
    hero: [],
    preroll: [],
    minDisplaySec: 0,
  });
});
