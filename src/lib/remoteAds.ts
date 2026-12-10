export const ADS_CONFIG_URL = 'https://torrplayer-ads.liensonoptic-vn.workers.dev/config.json';

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;

export type RemoteAdItem = {
  id: string;
  image_url: string;
  title: string;
  subtitle: string;
  qr_url: string;
  qr_label: string;
};

export type RemoteAdsResult = {
  hero: RemoteAdItem[];
  preroll: RemoteAdItem[];
  minDisplaySec: number;
};

const EMPTY_ADS: RemoteAdsResult = { hero: [], preroll: [], minDisplaySec: 0 };

let cachedAt = 0;
let cachedResult: RemoteAdsResult | null = null;
let inflightRequest: Promise<RemoteAdsResult> | null = null;

function sanitizeHttpsUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

export function parseRemoteAdsConfig(cfg: unknown): RemoteAdsResult {
  if (!cfg || typeof cfg !== 'object') return EMPTY_ADS;
  const raw = cfg as { enabled?: unknown; items?: unknown; min_display_sec?: unknown };
  if (raw.enabled !== true || !Array.isArray(raw.items)) {
    return EMPTY_ADS;
  }

  const hero: RemoteAdItem[] = [];
  const preroll: RemoteAdItem[] = [];

  for (let i = 0; i < raw.items.length; i++) {
    const entry = raw.items[i];
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const imageUrl = sanitizeHttpsUrl(item.image_url);
    if (!imageUrl) continue;

    const qrLabel = typeof item.qr_label === 'string' ? item.qr_label.trim() : '';
    const parsedItem: RemoteAdItem = {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ad-${i}`,
      image_url: imageUrl,
      title: typeof item.title === 'string' ? item.title.trim() : '',
      subtitle: typeof item.subtitle === 'string' ? item.subtitle.trim() : '',
      qr_url: sanitizeHttpsUrl(item.qr_url),
      qr_label: qrLabel,
    };

    if (qrLabel.toUpperCase() === 'HERO_SLIDE') {
      hero.push(parsedItem);
    } else {
      preroll.push(parsedItem);
    }
  }

  const rawMinSec = Number(raw.min_display_sec);
  const minDisplaySec = Number.isFinite(rawMinSec) && rawMinSec > 0 ? rawMinSec : 0;
  return { hero, preroll, minDisplaySec };
}

export async function fetchRemoteAds(forceRefresh = false): Promise<RemoteAdsResult> {
  const now = Date.now();
  if (!forceRefresh && cachedResult && now - cachedAt < CACHE_TTL_MS) {
    return cachedResult;
  }
  if (inflightRequest) {
    return inflightRequest;
  }

  inflightRequest = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
    try {
      const response = await fetch(`${ADS_CONFIG_URL}?_t=${Date.now()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!response.ok) {
        return cachedResult ?? EMPTY_ADS;
      }
      const json: unknown = await response.json();
      const parsed = parseRemoteAdsConfig(json);
      cachedResult = parsed;
      cachedAt = Date.now();
      return parsed;
    } catch {
      return cachedResult ?? EMPTY_ADS;
    } finally {
      if (timer !== null) clearTimeout(timer);
      inflightRequest = null;
    }
  })();

  return inflightRequest;
}
