import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SYMBOL_TO_ID,
  SYMBOLS,
  normalizeDaoGiaText,
  phonemize,
  prepareOnnxUtterance,
  splitIntoOnnxChunks,
  stressFeatures,
} from '../src/lib/vietnamese-g2p';
import { VOICE_PROFILES } from '../src/lib/voices';

test('Vietnamese G2P symbol table and phonemizer produce bounded valid ONNX IDs', () => {
  assert.equal(SYMBOLS[0], '<pad>');
  assert.equal(SYMBOL_TO_ID['<bos>'], 1);
  assert.equal(SYMBOL_TO_ID['<eos>'], 2);

  const sample = 'Đạo khả đạo, phi thường Đạo. Trang Tử nói về tiêu dao tự tại!';
  const utt = phonemize(sample);
  assert.ok(utt.phonemeIds.length > 10);
  assert.equal(utt.phonemeIds[0], SYMBOL_TO_ID['<bos>']);
  assert.equal(utt.phonemeIds[utt.phonemeIds.length - 1], SYMBOL_TO_ID['<eos>']);
  assert.equal(utt.toneIds.length, utt.phonemeIds.length);
  assert.equal(utt.sylPos.length, utt.phonemeIds.length);
  assert.equal(utt.stress.length, utt.phonemeIds.length);
  assert.ok(utt.phonemeIds.every(id => Number.isInteger(id) && id >= 0 && id < SYMBOLS.length));
  assert.ok(utt.toneIds.every(t => Number.isInteger(t) && t >= 0 && t <= 6));

  const stressFlat = stressFeatures(utt);
  assert.equal(stressFlat.length, utt.phonemeIds.length * 3);

  const payload = prepareOnnxUtterance('Lịch Âm Dương – Đạo Gia “Nam Hoa Kinh” năm 2026.');
  assert.ok(!payload.normalizedText.includes('“'));
  assert.equal(payload.stressFlat.length, payload.phonemeIds.length * 3);
});

test('splitIntoOnnxChunks respects maxChars and ONNX 230-token cap even for long clauses', () => {
  const longProse = Array.from({ length: 12 }, (_, i) =>
    `Đoạn thứ ${i + 1} bàn về cách dưỡng sinh thuận theo tự nhiên, không cưỡng cầu danh lợi mà giữ tâm an định giữa biến dịch.`
  ).join(' ');
  const chunks = splitIntoOnnxChunks(longProse, 175);
  assert.ok(chunks.length >= 6);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 175, `Chunk too long: ${chunk.length}`);
    const ids = phonemize(chunk).phonemeIds;
    assert.ok(ids.length <= 230, `Token count exceeded cap: ${ids.length}`);
  }
  assert.equal(normalizeDaoGiaText('  “Tự tại” — vô vi…  '), 'Tự tại , vô vi.'.replace(' ,', ','));
});

test('Southern G2P emits Thuc Doan onset IDs 47..49 while Northern stays within 0..46', () => {
  const text = 'Trăng sáng rừng sâu, gió dịu dàng.';
  const north = phonemize(text, false);
  const south = phonemize(text, true);
  assert.ok(north.phonemeIds.every(id => id >= 0 && id < SYMBOLS.length));
  assert.ok(south.phonemeIds.every(id => id >= 0 && id <= 49));
  assert.ok(south.phonemeIds.includes(47), 'Missing ɹ (47) for r-');
  assert.ok(south.phonemeIds.includes(48), 'Missing ʂ (48) for s-');
  assert.ok(south.phonemeIds.includes(49), 'Missing ʈ (49) for tr-');
  assert.ok(south.phonemeIds.includes(SYMBOL_TO_ID['j']), 'Missing j glide for gi-/d-');

  const payload = prepareOnnxUtterance(text, true);
  assert.equal(payload.stressFlat.length, payload.phonemeIds.length * 3);
});

test('VOICE_PROFILES defines 1.0x default rate for Nam Minh and 0.9x for Thuc Doan', () => {
  assert.equal(VOICE_PROFILES['nam-minh'].defaultRate, 1.0);
  assert.equal(VOICE_PROFILES['thuc-doan'].defaultRate, 0.9);
});
