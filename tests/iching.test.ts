import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/lib/calendar';
import {
  SIXTY_DIRECT_HEXAGRAMS,
  TRIGRAMS,
  dailyDirectHexagram,
  hexagramByMask,
  hexagramByNumber,
  maiHoaHexagram,
} from '../src/data/iching';

test('All 64 King Wen hexagrams, masks, Unicode symbols, and famous pairs map accurately', () => {
  assert.equal(TRIGRAMS.length, 8);
  const seenNumbers = new Set<number>();
  const seenMasks = new Set<number>();
  for (let n = 1; n <= 64; n++) {
    const h = hexagramByNumber(n);
    seenNumbers.add(h.number);
    seenMasks.add(h.mask);
    assert.equal(h.number, n);
    assert.equal(h.symbol, String.fromCodePoint(0x4dbf + n));
    assert.equal(hexagramByMask(h.mask).number, n);
    assert.ok(h.name.length > 0 && h.title.length > 4 && h.advice.length > 10);
  }
  assert.equal(seenNumbers.size, 64);
  assert.equal(seenMasks.size, 64);

  // Check upper/lower famous hexagrams: Địa Thiên Thái (#11), Thiên Địa Bĩ (#12), Địa Lôi Phục (#24), Thủy Hỏa Ký Tế (#63), Hỏa Thủy Vị Tế (#64)
  assert.equal(hexagramByNumber(11).upper.name, 'Khôn');
  assert.equal(hexagramByNumber(11).lower.name, 'Càn');
  assert.equal(hexagramByNumber(12).upper.name, 'Càn');
  assert.equal(hexagramByNumber(12).lower.name, 'Khôn');
  assert.equal(hexagramByNumber(24).upper.name, 'Khôn');
  assert.equal(hexagramByNumber(24).lower.name, 'Chấn');
  assert.equal(hexagramByNumber(24).symbol, '䷗');
  assert.equal(hexagramByNumber(63).upper.name, 'Khảm');
  assert.equal(hexagramByNumber(63).lower.name, 'Ly');
  assert.equal(hexagramByNumber(64).upper.name, 'Ly');
  assert.equal(hexagramByNumber(64).lower.name, 'Khảm');
});

test('60 Quẻ Trực Nhật excludes 4 cardinal seasonal hexagrams and cycles 1-1 over 60 Hoa Giáp days', () => {
  assert.equal(SIXTY_DIRECT_HEXAGRAMS.length, 60);
  const excluded = new Set([29, 30, 51, 58]);
  assert.ok(SIXTY_DIRECT_HEXAGRAMS.every(h => !excluded.has(h.number)));

  const start = { day: 1, month: 1, year: 2026 };
  const sixtyDays = Array.from({ length: 60 }, (_, i) => dailyDirectHexagram(addDays(start, i)).hexagram.number);
  assert.equal(new Set(sixtyDays).size, 60);
  assert.equal(dailyDirectHexagram(addDays(start, 60)).hexagram.number, sixtyDays[0]);
});

test('maiHoaHexagram produces valid primary, nuclear (Hổ), and changed (Biến) hexagrams across hours', () => {
  const sampleDate = { day: 9, month: 12, year: 2026 };
  for (let h = 0; h < 24; h += 2) {
    const res = maiHoaHexagram(sampleDate, h);
    assert.ok(res.primary.number >= 1 && res.primary.number <= 64);
    assert.ok(res.nuclear.number >= 1 && res.nuclear.number <= 64);
    assert.ok(res.changed.number >= 1 && res.changed.number <= 64);
    assert.ok(res.movingLine >= 1 && res.movingLine <= 6);
    assert.notEqual(res.changed.number, res.primary.number);
    assert.equal(res.changed.mask, res.primary.mask ^ (1 << (res.movingLine - 1)));
  }
});
