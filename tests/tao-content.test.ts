import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapters, searchChapters, EMPTY_PERSONAL } from '../src/lib/personal';
import { buildSpeechQueue, generateSecMsGec, sha256HexAscii, splitIntoSentences } from '../src/lib/speech';
import { quotes } from '../src/data/quotes';
import { chapterTranslation } from '../src/data/tao-translations';

test('Hán Việt (Vương Bật) replaces Chinese on daily quotes and all 81 chapters', () => {
  const chinese = /[\u3400-\u9fff]/u;
  assert.match(chapters[0].phonetic, /Đạo khả đạo, phi thường Đạo/);
  assert.match(chapters[80].phonetic, /Tín ngôn bất mỹ/);
  assert.equal(chapters.length, 81);
  assert.equal(quotes.length, 81);
  chapters.forEach((c, i) => {
    assert.equal(c.chapter, i + 1);
    assert.ok(c.phonetic.length >= 80 && c.phonetic.includes('\n'));
    assert.ok(c.poem.split('\n').length === 4);
    assert.ok(c.translation.length >= 80 && c.translation.includes('\n'));
    assert.ok(Array.isArray(c.notes) && c.notes.length >= 1);
    assert.ok(c.allusion && c.allusion.title.length >= 4 && c.allusion.source.length >= 4 && c.allusion.story.length >= 80 && c.allusion.connection.length >= 30);
    assert.ok(!chinese.test(c.phonetic + c.illustration + c.poem + c.translation + c.allusion.title + c.allusion.source + c.allusion.story + c.allusion.connection));
    assert.equal(quotes[i].chapter, c.chapter);
    assert.equal(quotes[i].poem, c.poem);
    assert.ok(!chinese.test(quotes[i].phonetic));
    assert.ok(!Object.hasOwn(c, 'original'));
    assert.ok(!Object.hasOwn(quotes[i], 'original'));
  });
  assert.ok(searchChapters('dao kha dao', '', false, EMPTY_PERSONAL).some(c => c.chapter === 1));
  assert.ok(searchChapters('thuong thien nhuoc thuy', '', false, EMPTY_PERSONAL).some(c => c.chapter === 8));
  assert.ok(searchChapters('muon doi khong phai', '', false, EMPTY_PERSONAL).some(c => c.chapter === 1));
  assert.ok(searchChapters('tai ong mat ngua', '', false, EMPTY_PERSONAL).some(c => c.chapter === 58));
  assert.ok(searchChapters('bao dinh mo bo', '', false, EMPTY_PERSONAL).some(c => c.chapter === 43));
});

test('Public-domain & self-authored translations cover all 81 chapters with Ngô Tất Tố – Nguyễn Đức Tịnh notes', () => {
  const available = chapters.filter(c => chapterTranslation(c.chapter));
  assert.equal(available.length, 81);
  for (const c of available) {
    const translation = chapterTranslation(c.chapter)!;
    assert.match(translation.translator, /Ngô Tất Tố – Nguyễn Đức Tịnh/);
    assert.equal(translation.rights, 'public-domain-and-author-original');
    assert.ok(translation.prose.length >= 80 && translation.poem.split('\n').length === 4);
    assert.ok(!/[\u3400-\u9fff]|nhantu\.net|Nguyễn Văn Thọ/u.test(translation.prose + translation.poem));
  }
  assert.match(chapterTranslation(1)!.prose, /Không tên là khởi đầu của trời đất/);
  assert.match(chapterTranslation(1)!.poem, /Đạo mà nói được thành lời/);
});

test('Three-scene captions cover all 81 chapters without Chinese or mismatched ordering', () => {
  const captions = JSON.parse(readFileSync('src/data/tao-detail-captions.json', 'utf8'));
  assert.equal(captions.length, 81);
  captions.forEach((item: { chapter: number; panels: string[] }, i: number) => {
    assert.equal(item.chapter, i + 1);
    assert.equal(item.panels.length, 3);
    assert.ok(item.panels.every(text => text.length > 15 && !/[\u3400-\u9fff]/u.test(text)));
  });
});

test('On-device speech queue builder prepares translation and allusion segments for all 81 chapters', () => {
  assert.equal(
    sha256HexAscii('abc'),
    'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD'
  );
  assert.equal(generateSecMsGec(1730200000000).length, 64);
  assert.ok(splitIntoSentences('Đạo mà nói ra được thì không phải là Đạo vĩnh hằng. Tên mà gọi ra được thì không phải là tên vĩnh hằng.').length >= 2);
  for (const chapter of chapters) {
    const trQueue = buildSpeechQueue(chapter, 'translation');
    const alQueue = buildSpeechQueue(chapter, 'allusion');
    const bothQueue = buildSpeechQueue(chapter, 'both');
    assert.ok(trQueue.length >= 2);
    assert.ok(alQueue.length >= 3);
    assert.equal(bothQueue.length, trQueue.length + alQueue.length);
    assert.ok(trQueue.every(s => s.kind === 'translation' && s.text.length > 5));
    assert.ok(alQueue.every(s => s.kind === 'allusion' && s.text.length > 5));
    assert.match(alQueue[0].text, new RegExp(chapter.allusion.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});
