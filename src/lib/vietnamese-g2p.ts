// Deterministic rule-based Northern (Hanoi) Vietnamese text normalizer & G2P
// for nam-minh-daogia-v1-fp16.onnx (ported cleanly from tiny-voca-vi/web/g2p.ts).

export const SPECIALS = ['<pad>', '<bos>', '<eos>', '<sp>', ',', '.', '?', '!', ';', ':', '—'];
export const PUNCTUATION = new Set([',', '.', '?', '!', ';', ':', '—']);

const ONSETS = [
  'b', 'm', 'f', 'v', 't', 'tʰ', 'd', 'n', 'l', 's', 'z',
  'tɕ', 'ɲ', 'k', 'x', 'ɣ', 'ŋ', 'h', 'p',
];
const VOWELS = [
  'i', 'e', 'ɛ', 'ɯ', 'ɤ', 'ə', 'aː', 'a', 'u', 'o', 'ɔ',
  'iə', 'ɯə', 'uə',
];
const GLIDES = ['w', 'j'];
const EXTRA_CODAS = ['c'];

export const SYMBOLS: string[] = [...SPECIALS, ...ONSETS, ...VOWELS, ...GLIDES, ...EXTRA_CODAS];
export const SYMBOL_TO_ID: Record<string, number> = Object.fromEntries(SYMBOLS.map((s, i) => [s, i]));
const BI_VI_EXTRA_IDS: Record<string, number> = {
  'ɹ': 47,
  'ʂ': 48,
  'ʈ': 49,
};
const BI_PUNCT_IDS: Record<string, number> = {
  '"': 110,
  "'": 111,
  '(': 112,
  ')': 113,
  '…': 114,
};
const BI_PUNCT_MAP: Record<string, string> = {
  '“': '"',
  '”': '"',
  '«': '"',
  '»': '"',
  '‘': "'",
  '’': "'",
  '–': '—',
  '-': '—',
  '...': '…',
};
const BI_UNK_ID = 109;
const BI_CLAUSE_PUNCT_IDS = new Set([8, 9, 10]);
const BI_CLOSING_QUOTE_IDS = new Set([110, 111, 113]);
const BI_TOKEN_RE = /([↑↓→]?)([A-Za-zÀ-ỹà-ỹ]+)(‿?)|\.{3}|[,.;:!?—–“”"'‘’«»()…-]/gu;

const TONE_COMBINING: Record<string, number> = {
  '\u0300': 2, // huyền
  '\u0301': 3, // sắc
  '\u0309': 4, // hỏi
  '\u0303': 5, // ngã
  '\u0323': 6, // nặng
};

const ONSET_RULES: [string, string][] = [
  ['ngh', 'ŋ'], ['ng', 'ŋ'], ['nh', 'ɲ'], ['ch', 'tɕ'], ['tr', 'tɕ'],
  ['th', 'tʰ'], ['ph', 'f'], ['kh', 'x'], ['gh', 'ɣ'], ['gi', 'z'],
  ['qu', 'kw'],
  ['b', 'b'], ['m', 'm'], ['v', 'v'], ['t', 't'], ['đ', 'd'],
  ['n', 'n'], ['l', 'l'], ['s', 's'], ['x', 's'], ['d', 'z'],
  ['r', 'z'], ['c', 'k'], ['k', 'k'], ['g', 'ɣ'], ['h', 'h'], ['p', 'p'],
];

const CODA_RULES: [string, string][] = [
  ['ng', 'ŋ'], ['nh', 'ɲ'], ['ch', 'c'],
  ['m', 'm'], ['n', 'n'], ['p', 'p'], ['t', 't'], ['c', 'k'],
];

type SylTok = [string, number, number];

const OVERRIDES: Record<string, SylTok[]> = {
  internet: [['i', 1, 1], ['n', 1, 2], ['t', 1, 0], ['ɤ', 1, 1], ['n', 3, 0], ['ɛ', 3, 1], ['t', 3, 2]],
  email: [['i', 1, 1], ['m', 1, 0], ['e', 1, 1], ['w', 1, 2]],
  video: [['v', 1, 0], ['i', 1, 1], ['d', 1, 0], ['e', 1, 1], ['o', 1, 1]],
  ai: [['aː', 1, 1], ['j', 1, 2]],
};

const DIGITS_VI = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const VOWEL_CHARS = 'aăâeêioôơuưy';

export function stripTone(syllable: string): [string, number] {
  const nfd = syllable.toLowerCase().normalize('NFD');
  let tone = 1;
  let kept = '';
  for (const ch of nfd) {
    if (ch in TONE_COMBINING) tone = TONE_COMBINING[ch];
    else kept += ch;
  }
  return [kept.normalize('NFC'), tone];
}

export function numberToWords(n: number): string {
  if (n < 0) return 'âm ' + numberToWords(-n);
  if (n < 10) return DIGITS_VI[n];
  if (n < 20) {
    if (n === 10) return 'mười';
    if (n === 15) return 'mười lăm';
    return 'mười ' + DIGITS_VI[n - 10];
  }
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    const head = DIGITS_VI[tens] + ' mươi';
    if (ones === 0) return head;
    if (ones === 1) return head + ' mốt';
    if (ones === 4) return head + ' tư';
    if (ones === 5) return head + ' lăm';
    return head + ' ' + DIGITS_VI[ones];
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    const head = DIGITS_VI[hundreds] + ' trăm';
    if (rem === 0) return head;
    if (rem < 10) return head + ' linh ' + DIGITS_VI[rem];
    return head + ' ' + numberToWords(rem);
  }
  const units: [number, string][] = [[1_000_000_000, 'tỷ'], [1_000_000, 'triệu'], [1_000, 'nghìn']];
  for (const [scale, label] of units) {
    if (n >= scale) {
      const major = Math.floor(n / scale);
      const rem = n % scale;
      const head = numberToWords(major) + ' ' + label;
      if (rem === 0) return head;
      if (rem < 100 && scale >= 1_000) {
        if (rem < 10) return head + ' không trăm linh ' + DIGITS_VI[rem];
        return head + ' không trăm ' + numberToWords(rem);
      }
      return head + ' ' + numberToWords(rem);
    }
  }
  return String(n);
}

const CURRENCY: Record<string, string> = {
  USD: 'đô la Mỹ', EUR: 'ơ rô', GBP: 'bảng Anh', JPY: 'yên Nhật', CNY: 'nhân dân tệ',
  RMB: 'nhân dân tệ', KRW: 'uôn', THB: 'bạt Thái', VND: 'đồng', VNĐ: 'đồng',
};
const SYMBOL_CURRENCY: Record<string, string> = {
  $: 'đô la', '€': 'ơ rô', '£': 'bảng Anh', '¥': 'yên', '₫': 'đồng', '₩': 'uôn', '฿': 'bạt',
};
const UNITS: Record<string, string> = {
  'km/h': 'ki lô mét trên giờ', kmh: 'ki lô mét trên giờ', 'km²': 'ki lô mét vuông',
  km2: 'ki lô mét vuông', 'm²': 'mét vuông', m2: 'mét vuông', km: 'ki lô mét', m: 'mét',
  dm: 'đề xi mét', cm: 'xen ti mét', mm: 'mi li mét', kg: 'ki lô gam', g: 'gam',
  mg: 'mi li gam', l: 'lít', ml: 'mi li lít', mL: 'mi li lít', ha: 'héc ta',
  s: 'giây', h: 'giờ', '°C': 'độ xê', '°F': 'độ ép', 'ºC': 'độ xê', '°': 'độ',
};
const PER_WORDS: string[] = ['lượng', 'chỉ', 'thùng', 'giờ', 'phút', 'giây', 'ngày', 'tuần', 'tháng', 'quý', 'năm', 'người', 'lít', 'tấn', 'tạ', 'kg', 'lần', 'chiếc'];
const ABBREV: Record<string, string> = {
  TP: 'thành phố', Tp: 'thành phố', TPHCM: 'thành phố Hồ Chí Minh', HCM: 'Hồ Chí Minh',
  HN: 'Hà Nội', VN: 'Việt Nam', AI: 'ây ai', km: 'ki lô mét', kg: 'ki lô gam',
  cm: 'xen ti mét', mm: 'mi li mét', ml: 'mi li lít',
};
const ENGLISH: Record<string, string> = {
  app: 'áp', online: 'on lai', offline: 'óp lai', website: 'oép sai', web: 'oép',
  email: 'i meo', internet: 'in tơ nét', video: 'vi đê ô', file: 'phai',
  android: 'an đờ roi', iphone: "'ai -phôn", samsung: 'sam sung',
  hanoi: 'hà nội', vietnam: 'việt nam', saigon: 'sài gòn',
};
const EN_LEXICON: Record<string, string> = {};
const SHORT_PARTS: string[] = ['air', 'app', 'bit', 'box', 'car', 'day', 'eye', 'fan', 'hot', 'job', 'key', 'net', 'pay', 'sea', 'sky', 'sun', 'tax', 'top', 'way', 'web'];
const NO_STRESS: string[] = ['dollar', 'dollars', 'euro', 'euros', 'calo', 'taxi', 'virus', 'vitamin', 'vaccine', 'robot', 'radio'];
const LETTERS: Record<string, string> = {
  a: 'a', b: 'bê', c: 'xê', d: 'đê', đ: 'đê', e: 'e', f: 'ép', g: 'giê', h: 'hát',
  i: 'i', j: 'gi', k: 'ca', l: 'lờ', m: 'mờ', n: 'nờ', o: 'ô', p: 'pê', q: 'quy',
  r: 'rờ', s: 'ét', t: 'tê', u: 'u', ư: 'ư', v: 'vê', w: 'vê kép', x: 'ích',
  y: 'i', z: 'dét', ă: 'á', â: 'ớ', ê: 'ê', ô: 'ô', ơ: 'ơ',
};
const F_VOWELS: Record<string, string> = {
  a: 'a', ă: 'ă', â: 'â', e: 'ê', ê: 'ê', i: 'i', o: 'ô', ô: 'ô', ơ: 'ơ', u: 'u', ư: 'ư', y: 'i',
  ai: 'ai', ay: 'ai', au: 'au', aw: 'o', ao: 'ao', aa: 'a', ei: 'ây', ey: 'ây', ee: 'i',
  eu: 'êu', ew: 'iu', oi: 'ôi', oy: 'ôi', oo: 'u', ou: 'u', ow: 'âu', ui: 'ui', uu: 'u', ii: 'i', ie: 'i', ea: 'i',
};
const F_CLOSED: Record<string, string> = { ê: 'e' };
const F_ONSET: Record<string, string> = {
  tch: 'ch', sch: 's', tsch: 'ch', gi: 'd', ch: 'ch', sh: 's', th: 'th', ph: 'ph', kh: 'kh',
  gh: 'gh', ng: 'ng', nh: 'nh', tr: 'tr', ck: 'k', qu: 'qu', wh: 'w', zh: 'd', dh: 'đ',
  bh: 'b', rh: 'r', ts: 'x', tz: 'x', cz: 'x', sz: 'x',
  b: 'b', c: 'k', ç: 'x', d: 'đ', đ: 'đ', f: 'ph', g: 'g', h: 'h', j: 'd', k: 'k', l: 'l',
  m: 'm', n: 'n', p: 'p', q: 'k', r: 'r', s: 's', t: 't', v: 'v', w: 'w', x: 'x', y: 'y', z: 'd',
};
const F_CODA: Record<string, string> = {
  m: 'm', n: 'n', ng: 'ng', nh: 'nh', p: 'p', b: 'p', f: 'p', v: 'p', ph: 'p', bh: 'p',
  t: 't', d: 't', đ: 't', dh: 't', s: 't', z: 't', th: 't', sh: 't', ch: 't', tch: 't',
  sch: 't', tsch: 't', ts: 't', tz: 't', cz: 't', sz: 't', zh: 't', j: 't', ç: 't', gi: 't',
  c: 'c', k: 'c', ck: 'c', g: 'c', gh: 'c', kh: 'c', q: 'c', x: 'c', l: 'n', r: 'c',
};
const SYLLABLE_RE = new RegExp(
  '^(?:ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdđghklmnprstvx])?' +
  '(?:(?:uyê|iê|yê|ươ|uô|oa|oă|oe|uâ|uê|uơ|uy|[aăâeêioôơuưy])(?:ng|nh|ch|[mnptc])?' +
  '|iêu|yêu|ươi|ươu|uôi|oai|oay|oao|oeo|uây|uya|uyu|ai|ay|ây|oi|ôi|ơi|ui|ưi|ao|au|âu|eo|êu|iu|ưu|ia|ua|ưa|uê|uơ|oo(?:ng|c))$'
);
const F_SILENT_E = /(?:c|g|v|ll|tl|ak|it|id|in|il|ir|ur|ar|iz|as|am|yp|at)e$/;

const LT = 'A-Za-zÀ-ỹ';
const alt = (keys: string[]) =>
  [...keys].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map(k => k.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('|');
const SIGNS = Object.keys(SYMBOL_CURRENCY).join('');
const MAG = 'nghìn|ngàn|triệu|tỷ|tỉ';
const CUR_PRE = new RegExp(`(?:US)?([${SIGNS}])\\s?(\\d+(?:[.,]\\d+)*)(\\s(?:${MAG})(?:\\s(?:${MAG}))*(?![${LT}]))?`, 'g');
const CUR_SUF = new RegExp(`(?<=\\d)\\s?([${SIGNS}])`, 'g');
const SLASH = new RegExp(`([${LT}°²³$€£¥₫]+)\\s?/\\s?(${alt([...Object.keys(UNITS), ...Object.keys(ENGLISH), ...PER_WORDS])})(?![${LT}\\d²³])`, 'g');
const PAIR = new RegExp(`(?<![${LT}])(${alt(Object.keys(CURRENCY))})\\s?/\\s?(${alt(Object.keys(CURRENCY))})(?![${LT}])`, 'g');
const TIME = new RegExp(`(?<![\\d.,])(\\d{1,2})[hg](\\d{2})?(?![${LT}\\d])`, 'g');
const UNIT = new RegExp(`(?<=\\d)\\s?(${alt(Object.keys(UNITS))})(?![${LT}\\d²³])`, 'g');
const TITLE = new RegExp(`(?<![${LT}])(TP|Tp|PGS|GS|TS|ThS|BS|KTS|LS|NSND|NSƯT)\\.\\s?(?=[${LT}])`, 'g');
const WORD = new RegExp(`[${LT}]+`, 'g');
const PER_LEFT = new Set(['đ', 'đồng', 'la', 'rô', 'Anh', 'yên', 'tệ']);
const has = (o: Record<string, string>, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function isSyllable(word: string): boolean {
  return SYLLABLE_RE.test(stripTone(word)[0]);
}

function fracWords(digits: string): string {
  if (digits.startsWith('0') || digits.length > 2) return [...digits].map(c => DIGITS_VI[Number(c)]).join(' ');
  return numberToWords(Number(digits));
}

function expandSymbols(s: string): string {
  s = s.replace(CUR_PRE, (_, sign, num, mag) => {
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(num)) num = num.replaceAll(',', '\0').replaceAll('.', ',').replaceAll('\0', '.');
    return `${num}${mag || ''} ${SYMBOL_CURRENCY[sign]}`;
  });
  s = s.replace(CUR_SUF, (_, sign) => ' ' + SYMBOL_CURRENCY[sign]);
  s = s.replace(PAIR, (_, a, b) => `${CURRENCY[a]} ${CURRENCY[b]}`);
  s = s.replace(SLASH, (m, left, right) => {
    if (!has(UNITS, left) && !has(CURRENCY, left) && !PER_LEFT.has(left)) return m;
    if (has(UNITS, left + '/' + right)) return m;
    return left + (has(UNITS, left) ? ' trên ' : ' một ') + (has(UNITS, right) ? UNITS[right] : has(ENGLISH, right) ? ENGLISH[right] : right);
  });
  s = s.replace(TIME, (_, h, mi) => `${h} giờ` + (mi && Number(mi) ? ` ${mi}` : ''));
  s = s.replace(UNIT, (_, u) => ' ' + UNITS[u]);
  s = s.replace(/(?<!\d)(?<!\d\.)(\d+)\.(\d{1,2})(?![\d.,])/g, (_, w, f) => `${w} chấm ${fracWords(f)}`);
  s = s.replace(/(?<=[A-Za-zĐ])-?(?=\d)|(?<=\d)(?=[A-Za-zĐ])/g, ' ');
  s = s.replace(/(?<![A-Za-zÀ-ỹ])TP\.?\s?HCM(?![A-Za-zÀ-ỹ])/g, ABBREV.TPHCM);
  return s.replace(TITLE, (_, t) => ABBREV[t] + ' ');
}

const F_BASE: Record<string, string> = { ø: 'o', æ: 'e', œ: 'e', ß: 's', ł: 'l', ð: 'đ', þ: 't', ı: 'i' };
const F_V = 'aăâeêioôơuưy';
const TONE_MARK = ['', '', '\u0300', '\u0301', '\u0309', '\u0303', '\u0323'];
const isV = (c: string | undefined) => c !== undefined && c !== '' && F_V.includes(c);

function addTone(syl: string, tone: number): string {
  if (tone < 2) return syl;
  let vs = [...syl].map((ch, i) => (isV(ch) ? i : -1)).filter(i => i >= 0);
  if (syl.startsWith('qu') && vs.length > 1) vs = vs.slice(1);
  let i = vs[0];
  for (const j of vs) if ('ăâêôơư'.includes(syl[j])) i = j;
  if (vs.length > 1 && 'ou'.includes(syl[vs[0]]) && 'aey'.includes(syl[vs[1]]) && i === vs[0]) i = vs[1];
  return (syl.slice(0, i + 1) + TONE_MARK[tone] + syl.slice(i + 1)).normalize('NFC');
}

const MARKS: Record<string, string> = { ' ': '‿', "'": '↑', '-': '→', '`': '↓' };
const tie = (stored: string) => (stored.includes(' ') ? stored.replace(/[ '`-]/g, c => MARKS[c]) : stored);

function guessStress(syls: string[], weak: boolean[]): string {
  const full = syls.map((_, i) => i).filter(i => !weak[i]);
  if (syls.length < 2 || !full.length) return syls.join(' ');
  let k = 0;
  if (full.length > 2) {
    k = full.length - 2;
    if (stripTone(syls[full[k]])[0].replace(new RegExp(`^(?:qu|gi(?=[${F_V}])|[^${F_V}]*)`), '').length < 2) k -= 1;
  }
  return tie(syls.map((x, i) => (weak[i] ? '`' : i === full[k] ? "'" : '') + x).join(' '));
}

function respellForeign(word: string): [string, boolean] | null {
  let chars: [string, number][] = [];
  for (const ch of word.toLowerCase().normalize('NFC')) {
    let [base, tone] = stripTone(ch);
    if (!has(F_ONSET, base) && !isV(base)) base = F_BASE[base] || base.normalize('NFD').slice(0, 1);
    if (isV(base)) chars.push([base, tone]);
    else if (has(F_ONSET, base)) chars.push([base, 1]);
  }
  const plain = chars.map(c => c[0]).join('');
  if (chars.length > 3 && chars[chars.length - 1][1] === 1 && F_SILENT_E.test(plain) && [...plain.slice(0, -1)].some(isV)) chars = chars.slice(0, -1);
  const src = chars;
  chars = src.filter((c, i) => !(i && c[0] === src[i - 1][0] && !isV(c[0])));
  const text = chars.map(c => c[0]).join('');
  const segs: [string, string, number][] = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const ch = text[i];
    if (isV(ch) && !(ch === 'y' && i + 1 < n && isV(text[i + 1]) && (!segs.length || segs[segs.length - 1][0] === 'V'))) {
      const two = text.slice(i, i + 2);
      const ok = two.length === 2 && has(F_VOWELS, two) && !('wy'.includes(two[1]) && i + 2 < n && isV(text[i + 2])) && !(two === 'ie' && i + 2 < n) && !(two === 'ea' && i + 2 === n);
      const size = ok ? 2 : 1;
      segs.push(['V', F_VOWELS[text.slice(i, i + size)], Math.max(...chars.slice(i, i + size).map(c => c[1]))]);
      i += size;
      continue;
    }
    let unit = '';
    for (const size of [4, 3, 2, 1]) {
      unit = text.slice(i, i + size);
      if (unit.length === size && has(F_ONSET, unit)) break;
    }
    if (unit === 'qu' && !(i + 2 < n && isV(text[i + 2]))) unit = 'q';
    if (unit === 'gi' && !(i + 2 < n && isV(text[i + 2]))) unit = 'g';
    if (unit === 'c' && i + 1 < n && 'eêiy'.includes(text[i + 1])) unit = 'ç';
    segs.push(['C', unit, 1]);
    i += unit === 'q' || unit === 'ç' ? 1 : unit.length;
  }
  if (!segs.some(x => x[0] === 'V')) return null;
  if (segs.filter(x => x[0] === 'V').length > 1) for (const x of segs) x[2] = 1;
  let clean = true;
  type ForeignSyl = [string, string, string, number, ...boolean[]];
  const syls: ForeignSyl[] = [];
  let pending: string[] = [];
  for (const [kind, val, tone] of segs) {
    if (kind === 'C') { pending.push(val); continue; }
    const onset = pending.length ? pending.pop()! : '';
    if (pending.length && syls.length && syls[syls.length - 1][2] === '') {
      const first = pending.shift()!;
      syls[syls.length - 1][2] = F_CODA[first] ?? '';
      if (syls[syls.length - 1][2] === '') clean = false;
      if (['m', 'n', 'ng'].includes(syls[syls.length - 1][2]) && onset !== 'r' && onset !== 'l') {
        const rest = pending.filter(u => !['d', 't', 'p'].includes(u));
        clean = clean && rest.length === pending.length;
        pending = rest;
      }
    }
    for (const u of pending) {
      const w = F_ONSET[u];
      syls.push(w === 'y' ? ['', 'i', '', 1] : w === 'w' ? ['', 'u', '', 1] : [w === 'k' ? 'c' : w, 'ơ', '', 2, true]);
      clean = false;
    }
    pending = [];
    let o = onset ? F_ONSET[onset] : '';
    let vowel = val;
    if (o === 'y') {
      if (vowel !== 'i') syls.push(['', 'i', '', 1]);
      o = '';
    } else if (o === 'w') {
      const glide = ({ a: 'oa', ai: 'oai', ê: 'oe', i: 'uy', u: 'u', ây: 'uây' } as Record<string, string>)[vowel];
      if (glide) { o = ''; vowel = glide; } else o = 'v';
    } else if (o === 'g' && 'eêi'.includes(vowel[0])) o = 'gh';
    else if (o === 'qu' && vowel[0] === 'u') o = 'k';
    syls.push([o, vowel, '', tone]);
  }
  if (pending.length) {
    const first = pending.shift()!;
    const last = syls[syls.length - 1];
    if (first === 'r' && last[1] === 'ê') last[1] = 'ơ';
    else if (first !== 'r') {
      last[2] = F_CODA[first] ?? '';
      clean = clean && last[2] !== '';
    }
    if (pending.length) clean = false;
  }
  const out: string[] = [];
  for (let [o, v, c, tone] of syls) {
    if (c) {
      if (v.length === 1 || v === 'oa' || v === 'oe' || v === 'uy') {
        v = F_CLOSED[v] ?? v;
        if ('iy'.includes(v[v.length - 1]) || v === 'ê') c = c === 'ng' ? 'nh' : c === 'c' ? 'ch' : c;
        else if (c === 'nh' && !'ae'.includes(v[v.length - 1])) c = 'n';
      } else { c = ''; clean = false; }
    }
    if (['p', 't', 'c', 'ch'].includes(c) && tone !== 3 && tone !== 6) tone = 3;
    out.push(addTone(o + v + c, tone));
  }
  return [guessStress(out, syls.map(x => x.length > 4)), clean];
}

function curated(low: string): string | undefined {
  if (!has(ENGLISH, low)) return undefined;
  const v = ENGLISH[low];
  if (!v.includes(' ') || NO_STRESS.includes(low)) return v;
  if (/['`-]/.test(v)) return tie(v);
  const syls = v.split(' ');
  const weak = syls.map((x, i) => i + 1 < syls.length && (x === 'sờ' || (/(?:[bcgđp]|ph|th)ờ$/.test(x) && 'lr'.includes(syls[i + 1][0]))));
  for (let i = 0; i < syls.length; i++) {
    const x = syls[i];
    if (!weak[i] && ![1, 3].includes(stripTone(x)[1]) && !((i + 1 === syls.length && 'ờồ'.includes(x.slice(-1))) || ['ần', 'ừn'].includes(x.slice(-2)))) return v;
  }
  return guessStress(syls, weak);
}

function english(low: string): string | undefined {
  const v = curated(low) ?? (has(EN_LEXICON, low) ? EN_LEXICON[low] : undefined);
  return v === undefined || v.includes('‿') || has(ENGLISH, low) ? v : tie(v);
}

function englishParts(low: string): string | undefined {
  let r: string | undefined;
  if ([...low].length >= 4 && /[a-z]$/.test(low) && !/[ăâđêôơư]/.test(stripTone(low)[0].normalize('NFC'))) {
    const plain = low.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (plain !== low) r = english(plain);
  }
  if (r || !/^[a-z]{7,}$/.test(low)) return r;
  let best = 0;
  for (let i = 3; i < low.length - 2; i++) {
    const a = english(low.slice(0, i));
    const b = english(low.slice(i));
    const short = Math.min(i, low.length - i);
    if (a && b && short > best && [low.slice(0, i), low.slice(i)].every(p => p.length > 3 || SHORT_PARTS.includes(p))) {
      r = a + ' ' + b;
      best = short;
    }
  }
  return r;
}

function readUnknown(w: string): string {
  if (isSyllable(w) || w.length < 2) return w;
  const known = englishParts(w.toLowerCase());
  if (known) return known;
  const r = respellForeign(w);
  if (r) return r[0];
  const ls = [...w.toLowerCase()].map(ch => stripTone(ch)[0]);
  if (w.length <= 4 && ls.every(c => has(LETTERS, c))) return ls.map(c => LETTERS[c]).join(' ');
  return w;
}

function oneWord(w: string): string {
  return (has(ABBREV, w) && ABBREV[w]) || english(w.toLowerCase()) || readUnknown(w);
}

function expandWords(s: string): string {
  s = s.replace(/(?<=[A-Za-z])[’'][sS](?![A-Za-zÀ-ỹ])/g, '');
  s = s.replace(/(?<=[nN])[’'](?=[tT](?![A-Za-zÀ-ỹ]))/g, '');
  const shouting = !/\p{Ll}/u.test(s);
  return s.replace(WORD, w => {
    const syll = isSyllable(w);
    if (!(shouting && syll)) {
      if (has(CURRENCY, w)) return CURRENCY[w];
      if (has(ABBREV, w)) return ABBREV[w];
    }
    const low = w.toLowerCase();
    if (has(ENGLISH, low)) return curated(low)!;
    if (has(EN_LEXICON, low) && !(w === w.toUpperCase() && w !== low && w.length <= 3 && !syll)) return tie(EN_LEXICON[low]);
    if (w === w.toUpperCase() && w !== low && w.length <= 6 && !syll) {
      const r = w.length >= 4 ? respellForeign(w) : null;
      if (r && r[1]) return r[0];
      return [...low].map(ch => LETTERS[stripTone(ch)[0]] ?? ch).join(' ');
    }
    const parts = w.match(/[A-ZĐ]?[^A-ZĐ]+|[A-ZĐ]+(?![^A-ZĐ])/g) ?? [];
    if (parts.length > 1 && w.length > 4 && parts.join('') === w && parts.every(p => p.length > 1)) return parts.map(oneWord).join(' ');
    return readUnknown(w);
  });
}

const SOUTHERN_PHONE_IDS = BI_VI_EXTRA_IDS;
const SOUTHERN_INITIALS: [string, string][] = [
  ['r', 'ɹ'],
  ['s', 'ʂ'],
  ['tr', 'ʈ'],
  ['gi', 'j'],
  ['d', 'j'],
];

function pauseMarks(s: string, keepQuotes = false): string {
  const isLowerChar = (ch: string) => ch !== '' && ch.toLowerCase() === ch && ch.toUpperCase() !== ch;
  s = s.replaceAll('\r\n', '\n').replaceAll('\r', '\n').trim();
  s = s.replace(/(?:^|(?<=\n))[ \t]*[-*•+–—][ \t]+/g, '•');
  if (s.startsWith('•')) s = s.slice(1);
  s = s.replace(/([^\s•])([ \t]*\n[\s•]*)([^\s•])/g, (_, prev, brk, nxt) => {
    if ('.,;:?!—…'.includes(prev)) return prev + ' ' + nxt;
    return prev + (isLowerChar(nxt) && brk.split('\n').length === 2 && !brk.includes('•') ? ' ' : '. ') + nxt;
  });
  s = s.replace(/•/g, ' ');
  s = s.replace(/(?<![A-Za-zÀ-ỹ])[vV]\.\s?[vV]\.?(?![A-Za-zÀ-ỹ])/g, 'vân vân');
  if (!keepQuotes) {
    s = s.replace(/(?:…|\.{2,})(\s*)(\S?)/g, (_, _w, n) => (n ? (isLowerChar(n) ? ', ' : '. ') + n : '.'));
  } else {
    s = s.replace(/\.{2,}/g, '…');
  }
  s = s.replace(/(?<![A-Za-zÀ-ỹ])([A-ZĐ])\.(?=\s?[A-ZĐ])/g, '$1 ');
  s = s.replace(/(?<=\s)[-–—](?=\s)/g, '—');
  s = s.replace(/(?<![\p{L}\p{N}_.,/–—-])([0-9]+(?:[.,][0-9]+)*)\s?[-–]\s?([0-9]+(?:[.,][0-9]+)*)(?![\p{L}\p{N}_/–—-]|[.,][0-9])/gu, (m, a, b) =>
    Number(a.replaceAll('.', '').replaceAll(',', '.')) < Number(b.replaceAll('.', '').replaceAll(',', '.')) ? `${a} đến ${b}` : m);
  if (!keepQuotes) {
    s = s.replace(/\s*[(\[{]\s*/g, ', ');
    s = s.replace(/\s*[)\]}]/g, ',');
  }
  s = s.replace(/\s+([,.;:?!])/g, '$1');
  s = s.replace(/,(?:\s*,)+/g, ',');
  s = s.replace(/,\s*([.;:?!—])/g, '$1');
  s = s.replace(/([.;:?!—])\s*,/g, '$1');
  s = s.replace(/,(?=[^\s\d])/g, ', ');
  return s.replace(/^[,\s]+/, '');
}

export function normalizeText(text: string, keepQuotes = false): string {
  let s = text.normalize('NFC')
    .replace(/[\u00d0\u0189]/g, 'Đ').replace(/[\u00f0\u0256]/g, 'đ')
    .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '');
  s = pauseMarks(s, keepQuotes).replaceAll('–', '—');
  if (!keepQuotes) {
    s = s
      .replaceAll('“', '').replaceAll('”', '').replaceAll('"', '')
      .replaceAll('‘', '').replaceAll('’', '').replaceAll("'", '');
  }
  s = s.replace(/(ngày\s+)?\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/gi, (_, p, d, mo, y) =>
    `${p || 'ngày '}${numberToWords(Number(d))} tháng ${numberToWords(Number(mo))} năm ${numberToWords(Number(y))}`);
  s = expandSymbols(s);
  s = s.replace(/\b(\d+(?:\.\d{3})*)(?:,(\d+))?%/g, (_, w, f) => {
    const whole = Number(w.replaceAll('.', ''));
    return f ? `${numberToWords(whole)} phẩy ${fracWords(f)} phần trăm` : `${numberToWords(whole)} phần trăm`;
  });
  s = s.replace(/(?<![\d.,])(\d+(?:\.\d{3})*)(?:,(\d+))?\s?(?:đ|VND|VNĐ)(?![A-Za-zÀ-ỹà-ỹ])/g, (_, w, f) =>
    `${numberToWords(Number(w.replaceAll('.', '')))}${f ? ' phẩy ' + fracWords(f) : ''} đồng`);
  s = s.replace(/\b(\d+(?:\.\d{3})*),(\d+)\b/g, (_, w, f) =>
    `${numberToWords(Number(w.replaceAll('.', '')))} phẩy ${fracWords(f)}`);
  s = s.replace(/\b\d{1,3}(?:\.\d{3})+\b|\b\d+\b/g, m => {
    const raw = m.replaceAll('.', '');
    if (raw.length > 12) return [...raw].map(c => DIGITS_VI[Number(c)]).join(' ');
    return numberToWords(Number(raw));
  });
  s = expandWords(s);
  return s.replace(/\s+/g, ' ').trim();
}

const NUCLEUS_MAP: Record<string, string> = {
  i: 'i', y: 'i', ê: 'e', e: 'ɛ', ư: 'ɯ', ơ: 'ɤ', â: 'ə',
  a: 'aː', ă: 'a', u: 'u', ô: 'o', o: 'ɔ',
  ia: 'iə', iê: 'iə', ya: 'iə', yê: 'iə',
  ưa: 'ɯə', ươ: 'ɯə', ua: 'uə', uô: 'uə',
};

const J_RHYMES = new Set(['ai', 'ay', 'ây', 'oi', 'ôi', 'ơi', 'ui', 'ưi']);
const W_RHYMES = new Set(['ao', 'au', 'âu', 'eo', 'êu', 'iu', 'ưu']);
const J_PREFIX = new Set(['a', 'ă', 'â', 'o', 'ô', 'ơ', 'u', 'ư', 'iê', 'ươ', 'uô']);

export function phonemizeSyllable(raw: string): SylTok[] {
  const low = raw.toLowerCase().normalize('NFC');
  if (low in OVERRIDES) return [...OVERRIDES[low]];
  const [base, tone] = stripTone(low);
  if (!base) return [];

  const out: SylTok[] = [];
  let rest = base;
  let medialW = false;

  if (rest === 'gi' || (rest.startsWith('gi') && rest.length > 2 && !VOWEL_CHARS.includes(rest[2]))) {
    out.push(['z', tone, 0]);
    rest = 'i' + rest.slice(2);
  } else if (rest.startsWith('giê')) {
    out.push(['z', tone, 0]);
    rest = 'iê' + rest.slice(3);
  } else {
    for (const [pat, ph] of ONSET_RULES) {
      if (rest.startsWith(pat)) {
        if (ph === 'kw') {
          out.push(['k', tone, 0]);
          medialW = true;
          rest = rest.slice(pat.length);
          if (!rest || !VOWEL_CHARS.includes(rest[0])) {
            medialW = false;
            rest = 'u' + rest;
          }
        } else {
          out.push([ph, tone, 0]);
          rest = rest.slice(pat.length);
        }
        break;
      }
    }
  }
  if (!rest) return out;

  let coda: string | null = null;
  for (const [pat, ph] of CODA_RULES) {
    if (rest.endsWith(pat) && rest.length > pat.length) {
      coda = ph;
      rest = rest.slice(0, -pat.length);
      break;
    }
  }

  if (!medialW && rest.length >= 2) {
    if (rest[0] === 'o' && 'aăe'.includes(rest[1])) {
      medialW = true;
      rest = rest.slice(1);
    } else if (rest[0] === 'u' && 'âêơy'.includes(rest[1])) {
      medialW = true;
      rest = rest.slice(1);
    }
  }

  if (coda === null && rest.length >= 2) {
    if (rest === 'iêu' || rest === 'yêu') { rest = 'iê'; coda = 'w'; }
    else if (rest === 'ươi') { rest = 'ươ'; coda = 'j'; }
    else if (rest === 'ươu') { rest = 'ươ'; coda = 'w'; }
    else if (rest === 'uôi') { rest = 'uô'; coda = 'j'; }
    else if (rest === 'uyê') { /* keep */ }
    else if ((rest.endsWith('i') || rest.endsWith('y')) && !J_RHYMES.has(rest)) {
      if (J_PREFIX.has(rest.slice(0, -1))) { coda = 'j'; rest = rest.slice(0, -1); }
    } else if (J_RHYMES.has(rest)) {
      coda = 'j';
      rest = rest === 'ay' ? 'ă' : rest.slice(0, -1);
    } else if (W_RHYMES.has(rest)) {
      coda = 'w';
      rest = rest === 'au' ? 'ă' : rest.slice(0, -1);
    } else if (rest === 'uya') {
      medialW = true;
      rest = 'iê';
    }
  }

  const nuc = rest === 'a' && (coda === 'ɲ' || coda === 'c') ? 'ɛ' : NUCLEUS_MAP[rest];
  if (medialW) out.push(['w', tone, 1]);
  if (nuc) out.push([nuc, tone, 1]);
  else {
    for (const ch of rest) {
      if (NUCLEUS_MAP[ch]) out.push([NUCLEUS_MAP[ch], tone, 1]);
    }
  }
  if (coda !== null) out.push([coda, tone, 2]);
  return out;
}

export interface TokenizedUtterance {
  symbols: string[];
  phonemeIds: number[];
  toneIds: number[];
  sylPos: number[];
  stress: number[];
  normalizedText: string;
}

const TOKEN_SPLIT_RE = /([↑↓→]?)([A-Za-zÀ-ỹà-ỹ]+)(‿?)|([,.;:!?—])/g;
const STRESS_TABLE: Record<number, number[]> = { 1: [1.15, 1, 1, 1.5, 0.3], 2: [0.75, 0.45, 0.5, -0.8, -0.3], 3: [0.65, 0.35, 0.35, -0.8, -0.6], 5: [0.8, 1, 1, -0.8, -0.3] };
const STRESS_LEVEL: Record<string, number> = { '↑': 1, '→': 0, '↓': 3, '': 2 };

export function stressFeatures(utt: TokenizedUtterance, amount = 1): number[] {
  return utt.stress.flatMap((level, i) => {
    const row = STRESS_TABLE[level];
    if (!row) return [level === 4 && amount > 0 ? 0 : 1, 0, 0];
    return [Math.max(0.3, 1 + (row[utt.sylPos[i]] - 1) * amount), row[3] * amount, row[4] * amount];
  });
}

export function phonemize(text: string, southern = false): TokenizedUtterance {
  const normalizedText = normalizeText(text);
  const symbols = ['<bos>'];
  const toneIds = [0];
  const sylPos = [3];
  const stress = [0];
  let prevWasWord = false;
  let tied = false;
  for (const [, mark, piece, tieMark, punct] of normalizedText.matchAll(TOKEN_SPLIT_RE)) {
    if (punct) {
      symbols.push(punct); toneIds.push(0); sylPos.push(3); stress.push(0);
      prevWasWord = tied = false;
    } else {
      if (prevWasWord) { symbols.push('<sp>'); toneIds.push(0); sylPos.push(3); stress.push(tied ? 4 : 0); }
      const level = tied || tieMark ? (mark === '' && !tieMark ? 5 : STRESS_LEVEL[mark]) : 0;
      tied = Boolean(tieMark);
      const syllable = phonemizeSyllable(piece);
      if (southern && syllable[0]?.[2] === 0) {
        const [plain] = stripTone(piece);
        const onset = SOUTHERN_INITIALS.find(([prefix]) => plain.startsWith(prefix));
        if (onset) syllable[0] = [onset[1], syllable[0][1], 0];
      }
      for (const [ph, t, pos] of syllable) {
        if (ph in SYMBOL_TO_ID || (southern && ph in SOUTHERN_PHONE_IDS)) {
          symbols.push(ph); toneIds.push(t); sylPos.push(pos); stress.push(level);
        }
      }
      prevWasWord = true;
    }
  }
  symbols.push('<eos>'); toneIds.push(0); sylPos.push(3); stress.push(0);
  return {
    symbols,
    phonemeIds: symbols.map(s => SYMBOL_TO_ID[s] ?? SOUTHERN_PHONE_IDS[s]),
    toneIds,
    sylPos,
    stress,
    normalizedText,
  };
}

export function normalizeDaoGiaText(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[“”"]/g, ' ')
    .replace(/[‘’']/g, ' ')
    .replace(/[–—]/g, ', ')
    .replace(/…/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function splitIntoOnnxChunks(text: string, maxChars = 175, southern = false): string[] {
  const cleaned = normalizeDaoGiaText(text);
  if (!cleaned) return [];
  const rawSentences = cleaned.match(/[^.!?;:]+[.!?;:]*/g) ?? [cleaned];
  const chunks: string[] = [];

  const fitsCap = (candidate: string) =>
    candidate.length <= maxChars && phonemize(candidate, true).phonemeIds.length <= 220;

  const pushChunk = (piece: string) => {
    const trimmed = piece.trim();
    if (!trimmed) return;
    if (fitsCap(trimmed)) {
      chunks.push(trimmed);
      return;
    }
    const subParts = trimmed.split(',').map(p => p.trim()).filter(Boolean);
    let buf = '';
    for (const sp of subParts) {
      const candidate = buf ? `${buf}, ${sp}` : sp;
      if (fitsCap(candidate)) {
        buf = candidate;
      } else {
        if (buf) chunks.push(buf);
        if (fitsCap(sp)) {
          buf = sp;
        } else {
          // Last-resort word split if a single clause exceeds token cap
          const words = sp.split(' ').filter(Boolean);
          let wbuf = '';
          for (const w of words) {
            const wc = wbuf ? `${wbuf} ${w}` : w;
            if (fitsCap(wc)) {
              wbuf = wc;
            } else {
              if (wbuf) chunks.push(wbuf);
              wbuf = w;
            }
          }
          buf = wbuf;
        }
      }
    }
    if (buf) chunks.push(buf);
  };

  let sentBuf = '';
  for (const s of rawSentences) {
    const t = s.trim();
    if (!t) continue;
    const combined = sentBuf ? `${sentBuf} ${t}` : t;
    if (fitsCap(combined)) {
      sentBuf = combined;
    } else {
      if (sentBuf) pushChunk(sentBuf);
      sentBuf = t;
    }
  }
  if (sentBuf) pushChunk(sentBuf);
  void southern;
  return chunks;
}

export type OnnxUtterancePayload = {
  phonemeIds: number[];
  toneIds: number[];
  sylPos: number[];
  stressFlat: number[];
  normalizedText: string;
};

export function prepareOnnxUtterance(text: string, southern = false): OnnxUtterancePayload {
  const utt = phonemize(normalizeDaoGiaText(text), southern);
  return {
    phonemeIds: utt.phonemeIds,
    toneIds: utt.toneIds,
    sylPos: utt.sylPos,
    stressFlat: stressFeatures(utt),
    normalizedText: utt.normalizedText,
  };
}

export type BilingualViUtterancePayload = {
  phonemeIds: number[];
  toneIds: number[];
  lexicalStress: number[];
  sylPos: number[];
  langId: number[];
  isPause: number[];
  stressVi: number[];
  discourseFlags: number[];
  normalizedText: string;
};

type BilingualRow = {
  id: number;
  tone: number;
  stress: number;
  pos: number;
  lang: number;
  sv: [number, number, number];
  flags: number[];
};

const BI_ZERO_STRESS: [number, number, number] = [0, 0, 0];

function biStructureRow(id: number, dialogue: boolean): BilingualRow {
  return {
    id,
    tone: 0,
    stress: 0,
    pos: 3,
    lang: 0,
    sv: BI_ZERO_STRESS,
    flags: [0, 0, 0, 0, +!dialogue, +dialogue, 0, 0, 0, 0, 0, 0],
  };
}

export function classifyChunkEnd(phonemeIds: number[]): 'comma' | 'clause' | 'sentence' {
  if (!phonemeIds.length) return 'sentence';
  let k = phonemeIds.length - 1;
  if (phonemeIds[k] === 2) k--;
  while (k >= 1 && BI_CLOSING_QUOTE_IDS.has(phonemeIds[k])) k--;
  const id = k >= 1 ? phonemeIds[k] : 0;
  if (id === 4) return 'comma';
  if (BI_CLAUSE_PUNCT_IDS.has(id)) return 'clause';
  return 'sentence';
}

export function prepareBilingualViUtterance(
  text: string,
  speakerId: 0 | 1 = 0
): BilingualViUtterancePayload {
  const normalizedText = normalizeText(text.normalize('NFC'), true);
  let dialogue = false;
  let turn = false;
  let dots = false;
  let left = false;
  let sentence = 1;
  let clause = 1;
  let paragraph = 1;
  let owner = 0;
  let tied = false;

  const rows: BilingualRow[] = [biStructureRow(1, dialogue)];
  const mark = (a: number, b: number, flagIndex: number) => {
    for (let i = a; i < b; i++) rows[i].flags[flagIndex] = 1;
  };

  const blocks = normalizedText.match(/[^\r\n]+|[\r\n]+/g) ?? [];
  for (const block of blocks) {
    if (/^[\r\n]/.test(block)) {
      const index = rows.length;
      mark(Math.max(paragraph, index - 1), index, 1);
      paragraph = clause = sentence = index;
      dots = left = tied = false;
      continue;
    }

    for (const m of block.matchAll(BI_TOKEN_RE)) {
      const raw = m[0];
      const markSym = m[1];
      const piece = m[2];
      const tieMark = m[3];
      const index = rows.length;

      if (piece) {
        if (rows[rows.length - 1].lang !== 0) {
          rows.push(biStructureRow(3, dialogue));
        }
        const level = tied || tieMark ? (markSym === '' && !tieMark ? 5 : STRESS_LEVEL[markSym]) : 0;
        tied = Boolean(tieMark);
        const row = STRESS_TABLE[level];

        const syllable = phonemizeSyllable(piece);
        if (syllable[0]?.[2] === 0) {
          const [plain] = stripTone(piece);
          const prefix = (speakerId === 1 ? /^(tr|gi|r|s|d)/ : /^(tr|r)/).exec(plain)?.[1];
          if (prefix) {
            const mapped: Record<string, string> = { tr: 'ʈ', gi: 'j', r: 'ɹ', s: 'ʂ', d: 'j' };
            syllable[0] = [mapped[prefix], syllable[0][1], 0];
          }
        }
        if (!syllable.length) continue;

        const first = rows.length;
        const emphatic = /^[^\p{Ll}]*\p{Lu}{2}/u.test(piece) || ['chính', 'nhất'].includes(piece.toLowerCase());
        for (const [ph, tone, pos] of syllable) {
          const id = SYMBOL_TO_ID[ph] ?? BI_VI_EXTRA_IDS[ph] ?? BI_UNK_ID;
          const isROnset = ph === 'ɹ' && pos === 0;
          let sv: [number, number, number];
          if (!row) {
            sv = [level === 4 ? 0 : isROnset ? 1.12 : 1, 0, 0];
          } else {
            const baseDur = Math.max(0.3, 1 + (row[pos] - 1));
            sv = [isROnset ? Math.max(baseDur, 1.05) : baseDur, row[3], row[4]];
          }
          rows.push({
            id,
            tone,
            stress: 0,
            pos,
            lang: 1,
            sv,
            flags: [0, 0, 0, 0, +!dialogue, +dialogue, 0, 0, 0, 0, 0, 0],
          });
        }

        if (index === paragraph) mark(first, rows.length, 0);
        if (turn) mark(first, rows.length, 6);
        if (left) mark(first, rows.length, 2);
        if (emphatic) mark(first, rows.length, 10);
        turn = false;
        owner++;
        continue;
      }

      tied = false;
      const sym = BI_PUNCT_MAP[raw] ?? raw;
      const pid = SYMBOL_TO_ID[sym] ?? BI_PUNCT_IDS[sym];
      if (pid === undefined) continue;
      if (sym === '"' || raw === '‘' || raw === '’') {
        dialogue = '“‘«'.includes(raw) || (!'”’»'.includes(raw) && !dialogue);
        turn = dialogue;
      }
      rows.push(biStructureRow(pid, dialogue));
      if (sym === ',' || sym === ';' || sym === ':' || sym === '—') {
        mark(clause, index + 1, 3);
        clause = index + 1;
        left = true;
        if (sym === '—' && index === paragraph) {
          dialogue = true;
          turn = true;
        }
      }
      if (sym === '…') dots = true;
      if (sym === '.' || sym === '?' || sym === '!') {
        if (sym === '?') mark(sentence, index + 1, dots ? 8 : 7);
        if (sym === '!') mark(sentence, index + 1, 9);
        sentence = clause = index + 1;
        dots = false;
        left = false;
      }
    }
  }

  if (owner === 0) {
    return {
      phonemeIds: [],
      toneIds: [],
      lexicalStress: [],
      sylPos: [],
      langId: [],
      isPause: [],
      stressVi: [],
      discourseFlags: [],
      normalizedText,
    };
  }

  mark(paragraph, Math.min(paragraph + 1, rows.length), 0);
  mark(rows.length - 1, rows.length, 1);
  rows.push(biStructureRow(2, dialogue));

  return {
    phonemeIds: rows.map(r => r.id),
    toneIds: rows.map(r => r.tone),
    lexicalStress: rows.map(r => r.stress),
    sylPos: rows.map(r => r.pos),
    langId: rows.map(r => r.lang),
    isPause: rows.map(r => (r.id > 0 && (r.id <= 10 || r.id >= 110) ? 1 : 0)),
    stressVi: rows.flatMap(r => r.sv),
    discourseFlags: rows.flatMap(r => r.flags),
    normalizedText,
  };
}
