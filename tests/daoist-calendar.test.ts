import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRANCHES,
  STEMS,
  addDays,
  canChiDay,
  solarToLunar,
} from '../src/lib/calendar';
import {
  daoistEventsForDate,
  napAmForCanChi,
  sexagenaryIndex,
  tichQuaiForLunarMonth,
  wellnessForHourAndTerm,
} from '../src/data/daoist-calendar';

test('sexagenaryIndex and napAmForCanChi cover all 60 Hoa Giáp pairs cleanly', () => {
  const seenPairs = new Map<string, number>();
  for (let i = 0; i < 60; i++) {
    const canChi = `${STEMS[i % 10]} ${BRANCHES[i % 12]}`;
    assert.equal(sexagenaryIndex(canChi), i);
    const info = napAmForCanChi(canChi);
    assert.ok(info.name.length > 4 && info.meaning.length > 6);
    assert.ok(['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'].includes(info.element));
    seenPairs.set(info.name, (seenPairs.get(info.name) ?? 0) + 1);
  }
  assert.equal(seenPairs.size, 30);
  for (const count of seenPairs.values()) {
    assert.equal(count, 2);
  }

  assert.equal(napAmForCanChi('Giáp Tý').name, 'Hải Trung Kim');
  assert.equal(napAmForCanChi('Ất Sửu').name, 'Hải Trung Kim');
  assert.equal(napAmForCanChi('Quý Hợi').name, 'Đại Hải Thủy');
  assert.equal(napAmForCanChi('Quý Hợi').element, 'Thủy');

  assert.equal(sexagenaryIndex('Không Hợp Lệ'), null);
  assert.equal(sexagenaryIndex('Giáp Sửu'), null);
  assert.equal(napAmForCanChi('Không Hợp Lệ').name, 'Hải Trung Kim');
});

test('daoistEventsForDate detects Tam Nguyên, Ngũ Lạp, Thánh Đản, Canh Thân/Giáp Tý, and Bát Tiết', () => {
  const foundKeys = new Set<string>();
  let canhThanSeen = 0;
  let giapTySeen = 0;
  const batTietSeen = new Set<string>();

  for (let i = 0; i < 365; i++) {
    const d = addDays({ year: 2026, month: 1, day: 1 }, i);
    const l = solarToLunar(d);
    const events = daoistEventsForDate(d);

    if (!l.leap && ['1/1', '15/1', '15/2', '5/5', '7/7', '15/7', '1/10', '15/10', '8/12'].includes(`${l.day}/${l.month}`)) {
      assert.ok(events.length >= 1, `Missing Daoist event on lunar ${l.day}/${l.month}`);
      foundKeys.add(`${l.day}/${l.month}`);
    }
    if (l.day === 15 && l.month === 2 && !l.leap) {
      assert.ok(events.some(e => e.title.includes('Thái Thượng Lão Quân')));
    }
    if (canChiDay(d) === 'Canh Thân') {
      canhThanSeen++;
      assert.ok(events.some(e => e.id === 'hoa-giap-canh-than'));
    }
    if (canChiDay(d) === 'Giáp Tý') {
      giapTySeen++;
      assert.ok(events.some(e => e.id === 'hoa-giap-giap-ty'));
    }
    for (const ev of events) {
      if (ev.category === 'bat-tiet') batTietSeen.add(ev.title);
    }
  }

  assert.equal(foundKeys.size, 9);
  assert.ok(canhThanSeen >= 6 && giapTySeen >= 6);
  assert.equal(batTietSeen.size, 8);
});

test('wellnessForHourAndTerm and tichQuaiForLunarMonth return complete entries for all hours and months', () => {
  for (let h = 0; h < 24; h++) {
    const w = wellnessForHourAndTerm(h, 'Đông chí');
    assert.ok(w.branchName.startsWith('Giờ '));
    assert.ok(w.timeRange.includes('–'));
    assert.ok(w.hourTip.length >= 20);
    assert.ok(w.seasonTip.includes('Nhất Dương Lai Phục'));

    const fallback = wellnessForHourAndTerm(h, 'Tiết không tồn tại');
    assert.ok(fallback.seasonTip.length >= 20);
  }

  const m11 = tichQuaiForLunarMonth(11);
  const m1 = tichQuaiForLunarMonth(1);
  const m4 = tichQuaiForLunarMonth(4);
  const m10 = tichQuaiForLunarMonth(10);
  assert.equal(m11.hexagram, 'Phục');
  assert.equal(m1.hexagram, 'Thái');
  assert.equal(m4.hexagram, 'Càn');
  assert.equal(m10.hexagram, 'Khôn');
  for (let m = 1; m <= 12; m++) {
    const t = tichQuaiForLunarMonth(m);
    assert.equal(t.lunarMonth, m);
    assert.ok(t.symbol.length >= 1 && t.title.length >= 4 && t.summary.length >= 15);
  }
});
