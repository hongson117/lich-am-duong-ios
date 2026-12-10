import localTranslations from './tao-translations.local.json';
export type TaoTranslation = { chapter: number; translator: string; prose: string; poem: string; notes: string[]; source: string; rights: string };
export function chapterTranslation(chapter: number): TaoTranslation | undefined {
  return (localTranslations as TaoTranslation[]).find(item => item.chapter === chapter);
}
