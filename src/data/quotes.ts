import { CivilDate, dayNumber, mod } from '../lib/calendar';
import passages from './tao-passages.json';
import phonetics from './tao-quote-phonetics.json';
import zhuangziRaw from './zhuangzi-chapters.json';
import type { DailyBookMode, ZhuangziChapter } from '../lib/personal';

export const TAO_SOURCE = 'https://zh.wikisource.org/wiki/%E8%80%81%E5%AD%90%E9%81%93%E5%BE%B7%E7%B6%93%E8%A8%BB';
export const ZHUANGZI_SOURCE = 'https://zh.wikisource.org/wiki/%E8%8E%8A%E5%AD%90';

export type TaoQuote = { chapter: number; phonetic: string; text: string; poem: string; meaning: string; translation: string; author: string };
export const quotes: TaoQuote[] = passages.map((passage, i) => ({ ...passage, phonetic: phonetics[i].phonetic }));

export function dailyQuote(date: CivilDate, hour?: number) {
  const slot = hour === undefined ? dayNumber(date) : dayNumber(date) * 24 + mod(Math.floor(hour), 24);
  return quotes[mod(slot, quotes.length)];
}

export type DailyContemplation =
  | {
      book: 'tao';
      chapter: number;
      eyebrow: string;
      phonetic: string;
      poem: string;
      author: string;
      title: string;
    }
  | {
      book: 'zhuangzi';
      chapter: number;
      eyebrow: string;
      phonetic: string;
      poem: string;
      author: string;
      title: string;
    };

const zhuangziList = zhuangziRaw as ZhuangziChapter[];

function toTaoContemplation(q: TaoQuote): DailyContemplation {
  return {
    book: 'tao',
    chapter: q.chapter,
    eyebrow: 'ĐẠO ĐỨC KINH MỖI NGÀY',
    phonetic: q.phonetic,
    poem: q.poem,
    author: q.author,
    title: `Chương ${q.chapter}`,
  };
}

function toZhuangziContemplation(z: ZhuangziChapter): DailyContemplation {
  const firstSentence = z.phonetic.split('\n')[0]?.trim() || z.phonetic;
  const excerptPoem = z.poem.split('\n').slice(0, 4).join('\n');
  return {
    book: 'zhuangzi',
    chapter: z.chapter,
    eyebrow: 'NAM HOA KINH MỖI NGÀY',
    phonetic: firstSentence,
    poem: excerptPoem,
    author: `Trang Tử · ${z.sectionLabel} ${z.chapter} (${z.title})`,
    title: z.title,
  };
}

export function dailyContemplationForBook(
  date: CivilDate,
  hour: number | undefined,
  book: 'tao' | 'zhuangzi'
): DailyContemplation {
  const base = hour === undefined ? dayNumber(date) : dayNumber(date) * 24 + mod(Math.floor(hour), 24);
  if (book === 'zhuangzi') {
    return toZhuangziContemplation(zhuangziList[mod(base, zhuangziList.length)]);
  }
  return toTaoContemplation(quotes[mod(base, quotes.length)]);
}

export function dailyContemplation(
  date: CivilDate,
  hour: number | undefined,
  mode: DailyBookMode = 'both'
): DailyContemplation {
  const slot = hour === undefined ? dayNumber(date) : dayNumber(date) * 24 + mod(Math.floor(hour), 24);
  if (mode === 'tao') {
    return toTaoContemplation(quotes[mod(slot, quotes.length)]);
  }
  if (mode === 'zhuangzi') {
    return toZhuangziContemplation(zhuangziList[mod(slot, zhuangziList.length)]);
  }
  // True 1-1 alternation: even slots show Lão Tử, odd slots show Trang Tử
  const half = Math.floor(slot / 2);
  if (mod(slot, 2) === 0) {
    return toTaoContemplation(quotes[mod(half, quotes.length)]);
  }
  return toZhuangziContemplation(zhuangziList[mod(half, zhuangziList.length)]);
}
