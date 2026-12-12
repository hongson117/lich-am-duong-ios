import phonetics from '../data/tao-phonetics.json';
import illustrationNotes from '../data/tao-illustration-notes.json';
import editorial from '../data/tao-chapters-editorial.json';
import zhuangziRaw from '../data/zhuangzi-chapters.json';
import zhuangziFullTextRaw from '../data/zhuangzi-fulltext.json';
import { Memorial, validateMemorial } from './memorials';

export const chapters = phonetics.map((c, i) => ({
  ...c,
  ...editorial[i],
  illustration: illustrationNotes[i].caption,
}));
export type Chapter = typeof chapters[number];

export type ClassicAllusion = {
  id: string;
  title: string;
  source: string;
  story: string;
  connection: string;
};

export type ZhuangziSection = 'noi-thien' | 'ngoai-thien' | 'tap-thien';

export type ZhuangziChapter = {
  chapter: number;
  section: ZhuangziSection;
  sectionLabel: 'Nội thiên' | 'Ngoại thiên' | 'Tạp thiên';
  title: string;
  subtitle: string;
  topic: string;
  poem: string;
  phonetic: string;
  translation: string;
  allusions: ClassicAllusion[];
  illustrationCaption: string;
  notes: string[];
  keywords: string[];
  source: string;
};

export type ZhuangziFullTextSection = {
  id: string;
  heading: string;
  hanVietSnippet?: string;
  text: string;
};

export type ZhuangziFullTextChapter = {
  chapter: number;
  title: string;
  intro: string;
  sections: ZhuangziFullTextSection[];
};

export const zhuangziChapters: ZhuangziChapter[] = zhuangziRaw as ZhuangziChapter[];
export const zhuangziFullText: ZhuangziFullTextChapter[] = zhuangziFullTextRaw as ZhuangziFullTextChapter[];

export function getZhuangziFullText(chapterNum: number): ZhuangziFullTextChapter | undefined {
  return zhuangziFullText.find(x => x.chapter === chapterNum);
}

export type DailyBookMode = 'both' | 'tao' | 'zhuangzi';
export type PreferredVoice = 'nam-minh' | 'thuc-doan';
export type ReminderSettings = {
  memorials: boolean;
  lunarDays: boolean;
  daoistDays?: boolean;
  when: 'morning' | 'evening-before';
};
export type PersonalData = {
  favorites: number[];
  notes: Record<string, string>;
  zhuangziFavorites?: number[];
  zhuangziNotes?: Record<string, string>;
  dailyBookMode?: DailyBookMode;
  preferredVoice?: PreferredVoice;
  readingProgress?: { tao?: number; zhuangzi?: number };
  reminders: ReminderSettings;
};
export const EMPTY_PERSONAL: PersonalData = {
  favorites: [],
  notes: {},
  reminders: { memorials: false, lunarDays: false, when: 'morning' },
};

export function backupBytes(text: string) {
  let bytes = 0;
  for (const ch of text) {
    const n = ch.codePointAt(0)!;
    bytes += n <= 0x7f ? 1 : n <= 0x7ff ? 2 : n <= 0xffff ? 3 : 4;
  }
  return bytes;
}

export const normalizeSearch = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

export function searchChapters(search: string, topic: string, favorites: boolean, personal: PersonalData) {
  const key = normalizeSearch(search.trim());
  return chapters.filter(
    c =>
      (!favorites || personal.favorites.includes(c.chapter)) &&
      (!topic || c.topic === topic) &&
      (!key ||
        normalizeSearch(
          `${c.chapter} ${c.title} ${c.topic} ${c.phonetic} ${c.poem} ${c.translation} ${c.allusion?.title ?? ''} ${c.allusion?.source ?? ''} ${c.allusion?.story ?? ''} ${c.allusion?.connection ?? ''}`
        ).includes(key))
  );
}

export function searchZhuangziChapters(
  search: string,
  section: '' | ZhuangziSection,
  topic: string,
  favorites: boolean,
  personal: PersonalData
): ZhuangziChapter[] {
  const favSet = personal.zhuangziFavorites ?? [];
  const key = normalizeSearch(search.trim());
  return zhuangziChapters.filter(c => {
    if (favorites && !favSet.includes(c.chapter)) return false;
    if (section && c.section !== section) return false;
    if (topic && c.topic !== topic) return false;
    if (!key) return true;
    const allusionBlob = c.allusions.map(a => `${a.title} ${a.story} ${a.connection}`).join(' ');
    const full = getZhuangziFullText(c.chapter);
    const fullHeadings = full ? full.sections.map(s => s.heading).join(' ') : '';
    const hay = normalizeSearch(
      `${c.chapter} ${c.sectionLabel} ${c.title} ${c.subtitle} ${c.topic} ${c.poem} ${c.phonetic} ${c.translation} ${allusionBlob} ${fullHeadings} ${c.keywords.join(' ')}`
    );
    return hay.includes(key);
  });
}

export function validatePersonal(v: unknown): v is PersonalData {
  if (!v || typeof v !== 'object') return false;
  const p = v as PersonalData;
  const baseValid =
    Array.isArray(p.favorites) &&
    p.favorites.length <= 81 &&
    p.favorites.every(n => Number.isInteger(n) && n >= 1 && n <= 81) &&
    new Set(p.favorites).size === p.favorites.length &&
    !!p.notes &&
    typeof p.notes === 'object' &&
    !Array.isArray(p.notes) &&
    Object.entries(p.notes).every(
      ([k, value]) => /^([1-9]|[1-7][0-9]|8[01])$/.test(k) && typeof value === 'string' && value.length <= 10000
    ) &&
    !!p.reminders &&
    typeof p.reminders.memorials === 'boolean' &&
    typeof p.reminders.lunarDays === 'boolean' &&
    (p.reminders.daoistDays === undefined || typeof p.reminders.daoistDays === 'boolean') &&
    ['morning', 'evening-before'].includes(p.reminders.when);
  if (!baseValid) return false;
  if (p.zhuangziFavorites !== undefined) {
    if (
      !Array.isArray(p.zhuangziFavorites) ||
      p.zhuangziFavorites.length > 33 ||
      !p.zhuangziFavorites.every(n => Number.isInteger(n) && n >= 1 && n <= 33) ||
      new Set(p.zhuangziFavorites).size !== p.zhuangziFavorites.length
    ) {
      return false;
    }
  }
  if (p.zhuangziNotes !== undefined) {
    if (
      !p.zhuangziNotes ||
      typeof p.zhuangziNotes !== 'object' ||
      Array.isArray(p.zhuangziNotes) ||
      !Object.entries(p.zhuangziNotes).every(
        ([k, value]) => /^([1-9]|[12][0-9]|3[0-3])$/.test(k) && typeof value === 'string' && value.length <= 10000
      )
    ) {
      return false;
    }
  }
  if (p.dailyBookMode !== undefined && !['both', 'tao', 'zhuangzi'].includes(p.dailyBookMode)) {
    return false;
  }
  if (p.preferredVoice !== undefined && !['nam-minh', 'thuc-doan'].includes(p.preferredVoice)) {
    return false;
  }
  if (p.readingProgress !== undefined) {
    if (!p.readingProgress || typeof p.readingProgress !== 'object' || Array.isArray(p.readingProgress)) {
      return false;
    }
    const { tao, zhuangzi } = p.readingProgress;
    if (tao !== undefined && (!Number.isInteger(tao) || tao < 1 || tao > 81)) return false;
    if (zhuangzi !== undefined && (!Number.isInteger(zhuangzi) || zhuangzi < 1 || zhuangzi > 33)) return false;
  }
  return true;
}

export function encodeFullBackup(memorials: Memorial[], personal: PersonalData) {
  return JSON.stringify(
    { app: 'lich-am-duong', version: 3, exportedAt: new Date().toISOString(), memorials, personal },
    null,
    2
  );
}

export function decodeFullBackup(text: string): { memorials: Memorial[]; personal: PersonalData } {
  if (backupBytes(text) > 2_000_000) throw new Error('Tệp sao lưu quá lớn.');
  const d = JSON.parse(text);
  if (
    d.app !== 'lich-am-duong' ||
    ![1, 2, 3].includes(d.version) ||
    !Array.isArray(d.memorials) ||
    d.memorials.length > 1000 ||
    !d.memorials.every(validateMemorial) ||
    new Set(d.memorials.map((m: Memorial) => m.id)).size !== d.memorials.length
  ) {
    throw new Error('Tệp sao lưu không hợp lệ.');
  }
  const personal = d.version === 1 ? EMPTY_PERSONAL : d.personal;
  if (!validatePersonal(personal)) throw new Error('Ghi chú hoặc cài đặt trong tệp không hợp lệ.');
  return { memorials: d.memorials, personal };
}
