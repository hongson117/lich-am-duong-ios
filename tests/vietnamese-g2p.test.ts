import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SYMBOL_TO_ID,
  SYMBOLS,
  classifyChunkEnd,
  normalizeDaoGiaText,
  phonemize,
  prepareBilingualViUtterance,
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

test('VOICE_PROFILES maps Nam-Vi (0) and Nu-Vi (1) at 1.0x default rate', () => {
  assert.equal(VOICE_PROFILES['nam-minh'].speakerId, 0);
  assert.equal(VOICE_PROFILES['nam-minh'].label, 'Giọng Nam - Vi');
  assert.equal(VOICE_PROFILES['nam-minh'].defaultRate, 1.0);
  assert.equal(VOICE_PROFILES['thuc-doan'].speakerId, 1);
  assert.equal(VOICE_PROFILES['thuc-doan'].label, 'Giọng Nữ - Vi');
  assert.equal(VOICE_PROFILES['thuc-doan'].defaultRate, 1.0);
});

test('prepareBilingualViUtterance emits valid 8-tensor features for Nam-Vi (0) and Nu-Vi (1)', () => {
  const sample = 'Trang Tử nói: “Trăng sáng rừng sâu, gió dịu dàng…”';
  const male = prepareBilingualViUtterance(sample, 0);
  const female = prepareBilingualViUtterance(sample, 1);

  for (const [label, utt] of [['Nam-Vi', male], ['Nu-Vi', female]] as const) {
    const t = utt.phonemeIds.length;
    assert.ok(t >= 10 && t <= 256, `${label} unexpected length ${t}`);
    assert.equal(utt.toneIds.length, t);
    assert.equal(utt.lexicalStress.length, t);
    assert.equal(utt.sylPos.length, t);
    assert.equal(utt.langId.length, t);
    assert.equal(utt.isPause.length, t);
    assert.equal(utt.stressVi.length, t * 3);
    assert.equal(utt.discourseFlags.length, t * 12);
    assert.ok(utt.phonemeIds.every(id => Number.isInteger(id) && id >= 0 && id <= 114));
    assert.ok(utt.isPause.every(x => x === 0 || x === 1));
    assert.ok(utt.langId.every(x => x === 0 || x === 1));
    assert.ok(utt.phonemeIds.includes(47), `${label} missing ɹ (47)`);
    assert.ok(utt.phonemeIds.includes(49), `${label} missing ʈ (49)`);
    assert.ok(utt.phonemeIds.includes(110), `${label} missing quote token 110`);
  }

  assert.ok(!male.phonemeIds.includes(48), 'Nam-Vi should keep Northern s');
  assert.ok(female.phonemeIds.includes(48), 'Nu-Vi should emit Southern ʂ (48)');
  assert.equal(classifyChunkEnd(prepareBilingualViUtterance('Hỏi đáp,', 0).phonemeIds), 'comma');
  assert.equal(classifyChunkEnd(prepareBilingualViUtterance('Hỏi đáp.', 0).phonemeIds), 'sentence');
});
