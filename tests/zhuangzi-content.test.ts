import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_PERSONAL,
  getZhuangziFullText,
  searchZhuangziChapters,
  zhuangziChapters,
  zhuangziFullText,
} from '../src/lib/personal';
import { buildZhuangziSpeechQueue } from '../src/lib/speech';

const CHINESE_RE = /[\u3400-\u9fff]/u;
const EXPECTED_TOPICS = new Set([
  'Tự tại',
  'Nhìn đa chiều',
  'Dưỡng sinh',
  'Ứng xử',
  'Thuận tự nhiên',
  'Vô dụng hữu dụng',
]);

test('Nam Hoa Kinh covers 33 chapters (7 Nội thiên + 15 Ngoại thiên + 11 Tạp thiên) with 8-line lục bát and clean metadata', () => {
  assert.equal(zhuangziChapters.length, 33);
  assert.equal(zhuangziFullText.length, 33);

  const inner = zhuangziChapters.filter(c => c.section === 'noi-thien');
  const outer = zhuangziChapters.filter(c => c.section === 'ngoai-thien');
  const misc = zhuangziChapters.filter(c => c.section === 'tap-thien');
  assert.equal(inner.length, 7);
  assert.equal(outer.length, 15);
  assert.equal(misc.length, 11);

  zhuangziChapters.forEach((c, idx) => {
    assert.equal(c.chapter, idx + 1);
    assert.ok(EXPECTED_TOPICS.has(c.topic), `Unexpected topic on ch.${c.chapter}: ${c.topic}`);
    const poemLines = c.poem.split('\n').map(l => l.trim()).filter(Boolean);
    assert.equal(poemLines.length, 8, `Expected 8 lục bát lines on ch.${c.chapter}`);
    assert.ok(c.phonetic.length >= 20);
    assert.ok(c.translation.length >= 120);
    assert.ok(Array.isArray(c.allusions) && c.allusions.length >= 2);
    assert.ok(!CHINESE_RE.test(c.phonetic + c.poem + c.translation + c.illustrationCaption));
    for (const al of c.allusions) {
      assert.ok(al.title.length >= 4 && al.source.length >= 4);
      assert.ok(al.story.length >= 80 && al.connection.length >= 30);
      assert.ok(!CHINESE_RE.test(al.title + al.source + al.story + al.connection));
    }

    const full = getZhuangziFullText(c.chapter);
    assert.ok(full, `Missing fulltext for ch.${c.chapter}`);
    assert.equal(full.chapter, c.chapter);
    assert.ok(full.sections.length >= 2);
    for (const sec of full.sections) {
      assert.ok(sec.heading.length >= 3 && sec.text.length >= 100);
      assert.ok(!CHINESE_RE.test(sec.heading + (sec.hanVietSnippet ?? '') + sec.text));
    }
  });
});

test('Search and speech queue work across all 33 Nam Hoa Kinh chapters and modes', () => {
  assert.ok(searchZhuangziChapters('tieu dao du', '', '', false, EMPTY_PERSONAL).some(c => c.chapter === 1));
  assert.ok(searchZhuangziChapters('chim bang', 'noi-thien', '', false, EMPTY_PERSONAL).some(c => c.chapter === 1));
  assert.ok(searchZhuangziChapters('bao dinh', 'noi-thien', '', false, EMPTY_PERSONAL).some(c => c.chapter === 3));
  assert.ok(searchZhuangziChapters('dao chich', 'tap-thien', '', false, EMPTY_PERSONAL).some(c => c.chapter === 29));
  assert.ok(searchZhuangziChapters('thien ha', 'tap-thien', '', false, EMPTY_PERSONAL).some(c => c.chapter === 33));
  assert.equal(
    searchZhuangziChapters('', '', '', true, { ...EMPTY_PERSONAL, zhuangziFavorites: [2, 17, 33] }).map(c => c.chapter).join(','),
    '2,17,33'
  );

  for (const ch of zhuangziChapters) {
    const full = getZhuangziFullText(ch.chapter);
    const sumQ = buildZhuangziSpeechQueue(ch, full, 'summary');
    const alQ = buildZhuangziSpeechQueue(ch, full, 'allusion');
    const fullQ = buildZhuangziSpeechQueue(ch, full, 'fulltext');
    const allQ = buildZhuangziSpeechQueue(ch, full, 'all');
    assert.ok(sumQ.length >= 2 && sumQ[0].kind === 'poem');
    assert.ok(alQ.length >= ch.allusions.length);
    assert.ok(fullQ.length >= (full?.sections.length ?? 0));
    assert.equal(allQ.length, sumQ.length + alQ.length + fullQ.length);
  }
});
