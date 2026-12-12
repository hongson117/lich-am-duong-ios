import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'build', 'books');
const DOCS_DIR = path.join(ROOT, 'docs');
const APK_DIR = 'D:\\APK\\LichAmDuong\\APK';

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  if (typeof zlib.crc32 === 'function') return zlib.crc32(buf) >>> 0;
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function writeZip(outPath, entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const raw = entry.data;
    const crc = crc32(raw);
    const method = entry.store ? 0 : 8;
    const comp = entry.store ? raw : zlib.deflateRawSync(raw, { level: 6 });

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    locals.push(local, comp);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centrals.push(central);
    offset += local.length + comp.length;
  }

  const centralBuf = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.concat([...locals, centralBuf, eocd]));
}

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const paras = (text, cls = '') => {
  const attr = cls ? ` class="${cls}"` : '';
  return String(text ?? '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<p${attr}>${esc(l)}</p>`)
    .join('\n');
};

const BOOK_CSS = `@charset "utf-8";
html {
  -webkit-text-size-adjust: 100%;
}
body {
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif;
  line-height: 1.75;
  margin: 4% 6%;
  hyphens: none;
}
h1, h2, h3, h4 {
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif;
  font-weight: 700;
  line-height: 1.3;
  margin-top: 1.35em;
  margin-bottom: 0.45em;
  break-after: avoid;
  page-break-after: avoid;
}
h1 { font-size: 1.55em; margin-top: 0.3em; }
h2 { font-size: 1.22em; }
h3 {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 0.88em;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.78;
  margin-top: 1.6em;
}
h4 { font-size: 1.02em; margin-top: 0.4em; }
p {
  margin: 0 0 0.75em;
  text-align: justify;
  text-indent: 1.4em;
}
h1 + p, h2 + p, h3 + p, h4 + p,
figure + p, div + p, blockquote + p, hr + p,
p.noindent, p.kicker, p.subtitle, p.caption, .poem-box p {
  text-indent: 0;
}
.center { text-align: center; }
.kicker {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 0.8em;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  opacity: 0.72;
  margin-bottom: 0.3em;
}
.subtitle {
  font-style: italic;
  opacity: 0.82;
  margin-top: 0;
  margin-bottom: 1em;
}
.cover-page {
  text-align: center;
  margin: 0;
  padding: 0;
}
.cover-page img {
  max-width: 100%;
  max-height: 96vh;
  width: auto;
  height: auto;
  display: inline-block;
}
.titlepage {
  text-align: center;
  padding-top: 8%;
  padding-bottom: 6%;
}
.titlepage .author {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 0.9em;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.78;
  margin-bottom: 0.5em;
}
.titlepage h1 {
  font-size: 2.05em;
  margin: 0.15em 0 0.35em;
  letter-spacing: 0.02em;
}
.titlepage .edition {
  font-style: italic;
  opacity: 0.82;
  margin-bottom: 1.4em;
}
hr.ornament {
  border: 0;
  border-top: 1px solid currentColor;
  opacity: 0.32;
  width: 42%;
  margin: 1.4em auto;
}
.editorial-note p {
  text-indent: 0;
  font-size: 0.95em;
  margin-bottom: 0.9em;
}
.part-page {
  text-align: center;
  padding-top: 20%;
  padding-bottom: 12%;
}
.part-page h1 {
  font-size: 1.7em;
  margin-top: 0.3em;
  margin-bottom: 0.45em;
}
.part-page p {
  text-align: center;
  text-indent: 0;
  max-width: 30em;
  margin: 0.4em auto;
}
figure.illus {
  margin: 1em 0 1.25em;
  padding: 0;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}
figure.illus img {
  max-width: 100%;
  height: auto;
  border-radius: 6px;
}
figcaption.caption {
  font-size: 0.86em;
  font-style: italic;
  opacity: 0.78;
  margin-top: 0.45em;
  text-align: center;
  text-indent: 0;
}
.poem-box {
  border-left: 3px solid currentColor;
  padding: 0.45em 1em;
  margin: 0.9em 0 1.1em;
  font-style: italic;
  break-inside: avoid;
  page-break-inside: avoid;
}
.poem-box p { margin: 0.14em 0; text-align: left; }
.poem-box .luc { padding-left: 1.1em; }
.poem-box .bat { margin-bottom: 0.42em; }
.hanviet-box {
  border-top: 1px solid rgba(128,128,128,0.38);
  border-bottom: 1px solid rgba(128,128,128,0.38);
  padding: 0.75em 0.9em;
  margin: 0.9em 0 1.1em;
  font-size: 0.96em;
}
.hanviet-box p { text-indent: 0; margin-bottom: 0.45em; }
.hanviet-box p:last-child { margin-bottom: 0; }
.allusion {
  border: 1px solid rgba(128,128,128,0.32);
  border-radius: 6px;
  padding: 0.75em 0.95em;
  margin: 0.9em 0 1.1em;
  break-inside: avoid;
  page-break-inside: avoid;
}
.allusion h4 span { font-weight: 400; font-size: 0.9em; opacity: 0.78; }
.allusion p:last-child { margin-bottom: 0; }
section.fullsec { margin-top: 1em; }
blockquote.hv {
  border-left: 2px solid currentColor;
  padding-left: 0.85em;
  margin: 0.5em 0 0.75em;
  font-style: italic;
  opacity: 0.84;
}
blockquote.hv p { text-indent: 0; margin: 0; }
ul.notes {
  padding-left: 1.25em;
  margin: 0.5em 0 1em;
}
ul.notes li {
  margin-bottom: 0.45em;
  text-align: justify;
}
nav#toc ol {
  padding-left: 1.3em;
  line-height: 1.65;
}
nav#toc li { margin-bottom: 0.28em; }
nav#toc a { text-decoration: none; color: inherit; }
`;

function xhtmlDoc(title, body, cssHref = 'styles/book.css') {
  return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="vi" lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <link rel="stylesheet" type="text/css" href="${cssHref}" />
</head>
<body>
${body}
</body>
</html>
`;
}

function buildContainerXml() {
  return Buffer.from(
    `<?xml version="1.0" encoding="utf-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`,
    'utf8'
  );
}

async function renderBookCover({ bgImagePath, topKicker, title, subtitle, author, editionLine }) {
  const width = 1000;
  const height = 1500;
  const overlaySvg = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="topScrim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0E2821" stop-opacity="0.93"/>
          <stop offset="55%" stop-color="#0E2821" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#0E2821" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="botScrim" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#0E2821" stop-opacity="0"/>
          <stop offset="45%" stop-color="#0E2821" stop-opacity="0.78"/>
          <stop offset="100%" stop-color="#0E2821" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="620" fill="url(#topScrim)"/>
      <rect x="0" y="920" width="${width}" height="580" fill="url(#botScrim)"/>
      <rect x="44" y="44" width="${width - 88}" height="${height - 88}" fill="none" stroke="#DFB96E" stroke-opacity="0.78" stroke-width="2.5"/>
      <rect x="56" y="56" width="${width - 112}" height="${height - 112}" fill="none" stroke="#DFB96E" stroke-opacity="0.38" stroke-width="1"/>
      <text x="500" y="138" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="6" fill="#E9CB87">${esc(topKicker)}</text>
      <line x1="360" y1="168" x2="640" y2="168" stroke="#DFB96E" stroke-opacity="0.6" stroke-width="1.5"/>
      <text x="500" y="294" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="96" font-weight="700" letter-spacing="3" fill="#FAF6EC">${esc(title)}</text>
      <text x="500" y="362" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="34" font-style="italic" fill="#E3EAE2">${esc(subtitle)}</text>
      <line x1="340" y1="1250" x2="660" y2="1250" stroke="#DFB96E" stroke-opacity="0.55" stroke-width="1.5"/>
      <text x="500" y="1320" text-anchor="middle" font-family="Georgia, Times New Roman, serif" font-size="42" font-weight="700" letter-spacing="2" fill="#FAF6EC">${esc(author)}</text>
      <text x="500" y="1384" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" letter-spacing="2" fill="#DFB96E">${esc(editionLine)}</text>
    </svg>
  `);

  return sharp(bgImagePath)
    .resize(width, height, { fit: 'cover', position: 'center' })
    .composite([{ input: overlaySvg, left: 0, top: 0 }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}

function buildPartXhtml(kicker, title, summary) {
  return `<div class="part-page" epub:type="part">
  <p class="kicker">${esc(kicker)}</p>
  <h1>${esc(title)}</h1>
  <hr class="ornament" />
  <p>${esc(summary)}</p>
</div>`;
}

function buildContentOpf({ uuid, title, creator, subjects, description, manifest, spine }) {
  const subjectLines = subjects.map((s) => `<dc:subject>${esc(s)}</dc:subject>`).join('\n    ');
  return `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="vi">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">urn:uuid:${uuid}</dc:identifier>
    <dc:title>${esc(title)}</dc:title>
    <dc:creator>${esc(creator)}</dc:creator>
    <dc:language>vi</dc:language>
    ${subjectLines}
    <dc:description>${esc(description)}</dc:description>
    <meta property="dcterms:modified">2026-12-10T07:00:00Z</meta>
    <meta name="cover" content="cover-img"/>
  </metadata>
  <manifest>
    ${manifest.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spine.join('\n    ')}
  </spine>
  <guide>
    <reference type="cover" title="Trang bìa" href="cover.xhtml"/>
    <reference type="title-page" title="Trang tên sách" href="title.xhtml"/>
    <reference type="toc" title="Mục lục" href="nav.xhtml"/>
  </guide>
</package>`;
}

function buildTocNcx({ uuid, docTitle, navPointsXml }) {
  return `<?xml version="1.0" encoding="utf-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${uuid}"/>
    <meta name="dtb:depth" content="2"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${esc(docTitle)}</text></docTitle>
  <navMap>
    ${navPointsXml}
  </navMap>
</ncx>`;
}

async function buildTaoEpub() {
  const phonetics = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/tao-phonetics.json'), 'utf8'));
  const editorial = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/tao-chapters-editorial.json'), 'utf8'));
  const illusNotes = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/tao-illustration-notes.json'), 'utf8'));
  const chapters = phonetics.map((p, i) => ({
    ...p,
    ...editorial[i],
    illustration: illusNotes[i].caption,
  }));

  const coverBuf = await renderBookCover({
    bgImagePath: path.join(ROOT, 'assets/tao-details/tao-01.webp'),
    topKicker: 'ĐẠO GIA KINH ĐIỂN',
    title: 'ĐẠO ĐỨC KINH',
    subtitle: 'Trọn Bộ 81 Chương · Bản Vương Bật',
    author: 'Lão Tử',
    editionLine: 'PHIÊN ÂM · THƠ · DỊCH NGHĨA · ĐIỂN TÍCH',
  });

  const entries = [
    { name: 'mimetype', data: Buffer.from('application/epub+zip', 'ascii'), store: true },
    { name: 'META-INF/container.xml', data: buildContainerXml() },
    { name: 'OEBPS/styles/book.css', data: Buffer.from(BOOK_CSS, 'utf8') },
    { name: 'OEBPS/images/cover.jpg', data: coverBuf, store: false },
  ];

  const manifest = [
    '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="css" href="styles/book.css" media-type="text/css"/>',
    '<item id="cover-img" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>',
    '<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part1" href="part1.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part2" href="part2.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part3" href="part3.xhtml" media-type="application/xhtml+xml"/>',
  ];

  for (let i = 1; i <= chapters.length; i++) {
    const num = String(i).padStart(2, '0');
    const srcWebp = path.join(ROOT, 'assets/tao-details', `tao-${num}.webp`);
    const jpgBuf = await sharp(srcWebp)
      .resize({ width: 720, withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    const imgRel = `images/tao-${num}.jpg`;
    entries.push({ name: `OEBPS/${imgRel}`, data: jpgBuf, store: false });
    manifest.push(`<item id="img-${num}" href="${imgRel}" media-type="image/jpeg"/>`);
  }

  const spine = ['<itemref idref="cover"/>', '<itemref idref="title"/>', '<itemref idref="nav"/>'];
  const part1Links = [];
  const part2Links = [];
  const part1Ncx = [];
  const part2Ncx = [];
  let playOrder = 4; // 1=cover, 2=title, 3=nav

  for (const c of chapters) {
    const num = String(c.chapter).padStart(2, '0');
    const isPart1 = c.chapter <= 37;
    if (c.chapter === 1) {
      spine.push('<itemref idref="part1"/>');
      playOrder++;
    } else if (c.chapter === 38) {
      spine.push('<itemref idref="part2"/>');
      playOrder++;
    }

    const partTitle = isPart1 ? 'Thượng kinh · Đạo Kinh' : 'Hạ kinh · Đức Kinh';
    const poemLines = String(c.poem || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const poemHtml = poemLines
      .map((l, idx) => `<p class="${idx % 2 === 0 ? 'luc' : 'bat'}">${esc(l)}</p>`)
      .join('\n');

    const al = c.allusion;
    const alHtml = al
      ? `<div class="allusion">
  <h4>${esc(al.title)} <span>(${esc(al.source)})</span></h4>
  ${paras(al.story)}
  <p class="noindent"><strong>Liên hệ:</strong> ${esc(al.connection)}</p>
</div>`
      : '';

    const notesHtml = c.notes?.length
      ? `<h3>Chú giải &amp; Khảo cứu</h3>\n<ul class="notes">${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
      : '';

    const body = `<article epub:type="chapter">
  <p class="kicker">${esc(partTitle)} · Chương ${c.chapter} · ${esc(c.topic)}</p>
  <h1>Chương ${c.chapter}. ${esc(c.title)}</h1>
  <figure class="illus">
    <img src="../images/tao-${num}.jpg" alt="Minh họa Chương ${c.chapter}: ${esc(c.title)}" />
    ${c.illustration ? `<figcaption class="caption">${esc(c.illustration)}</figcaption>` : ''}
  </figure>
  <h3>Thơ minh họa</h3>
  <div class="poem-box">${poemHtml}</div>
  <h3>Phiên âm Hán Việt</h3>
  <div class="hanviet-box">${paras(c.phonetic)}</div>
  <h3>Dịch nghĩa</h3>
  ${paras(c.translation)}
  ${alHtml ? `<h3>Điển tích minh họa</h3>\n${alHtml}` : ''}
  ${notesHtml}
</article>`;

    const chapRel = `chapters/ch${num}.xhtml`;
    entries.push({
      name: `OEBPS/${chapRel}`,
      data: Buffer.from(xhtmlDoc(`Chương ${c.chapter}. ${c.title}`, body, '../styles/book.css'), 'utf8'),
    });
    manifest.push(`<item id="ch-${num}" href="${chapRel}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="ch-${num}"/>`);

    const label = `Chương ${c.chapter}. ${c.title}`;
    const navLi = `<li><a href="${chapRel}">${esc(label)}</a></li>`;
    const ncxPoint = `<navPoint id="np-ch${num}" playOrder="${playOrder++}"><navLabel><text>${esc(label)}</text></navLabel><content src="${chapRel}"/></navPoint>`;
    if (isPart1) {
      part1Links.push(navLi);
      part1Ncx.push(ncxPoint);
    } else {
      part2Links.push(navLi);
      part2Ncx.push(ncxPoint);
    }
  }

  entries.push({
    name: 'OEBPS/cover.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Bìa sách · Đạo Đức Kinh',
        `<div class="cover-page" epub:type="cover"><img src="images/cover.jpg" alt="Bìa sách Đạo Đức Kinh — Lão Tử" /></div>`
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/title.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Đạo Đức Kinh — Lão Tử',
        `<section class="titlepage" epub:type="titlepage">
  <p class="author">Lão Tử</p>
  <h1>Đạo Đức Kinh</h1>
  <p class="edition">Trọn bộ 81 chương theo bản Vương Bật</p>
  <hr class="ornament" />
  <div class="editorial-note">
    <p><em>Đạo Đức Kinh</em> là tác phẩm nền tảng của tư tưởng Đạo gia, gồm Thượng kinh (Đạo Kinh, Chương 1–37) luận về bản thể tự nhiên và quy luật vận hành của Đạo, cùng Hạ kinh (Đức Kinh, Chương 38–81) bàn về lẽ xử thế, trị quốc và tu dưỡng thân tâm.</p>
    <p>Ấn bản này trình bày đầy đủ 81 chương theo văn bản Vương Bật với phiên âm Hán Việt, thơ minh họa tứ tuyệt, bản dịch nghĩa, điển tích cổ thư, chú giải khảo cứu tham khảo từ <em>Lão Tử – Triết học khảo cứu</em> (Ngô Tất Tố – Nguyễn Đức Tịnh, 1942) và 81 tranh minh họa.</p>
  </div>
</section>`
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/part1.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Thượng kinh · Đạo Kinh',
        buildPartXhtml(
          'Phần I · Chương 1 – 37',
          'Thượng Kinh — Đạo Kinh',
          'Luận về thể tính vô hình của Đạo, lẽ tự nhiên vô vi và nguồn cội sinh thành muôn vật.'
        )
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/part2.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Hạ kinh · Đức Kinh',
        buildPartXhtml(
          'Phần II · Chương 38 – 81',
          'Hạ Kinh — Đức Kinh',
          'Bàn về Đức trong đời sống con người, đức trị yên dân, giữ nhu thắng cương và biết đủ an hòa.'
        )
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/nav.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Mục lục · Đạo Đức Kinh',
        `<nav epub:type="toc" id="toc">
  <h1>Mục lục</h1>
  <ol>
    <li><a href="title.xhtml">Trang tên sách &amp; Lời nói đầu</a></li>
    <li>
      <a href="part1.xhtml">Thượng Kinh — Đạo Kinh (Chương 1–37)</a>
      <ol>
        ${part1Links.join('\n        ')}
      </ol>
    </li>
    <li>
      <a href="part2.xhtml">Hạ Kinh — Đức Kinh (Chương 38–81)</a>
      <ol>
        ${part2Links.join('\n        ')}
      </ol>
    </li>
  </ol>
</nav>
<nav epub:type="landmarks" id="landmarks" hidden="hidden">
  <h2>Điểm đánh dấu</h2>
  <ol>
    <li><a epub:type="cover" href="cover.xhtml">Bìa sách</a></li>
    <li><a epub:type="titlepage" href="title.xhtml">Trang tên sách</a></li>
    <li><a epub:type="toc" href="nav.xhtml">Mục lục</a></li>
    <li><a epub:type="bodymatter" href="part1.xhtml">Bắt đầu đọc</a></li>
  </ol>
</nav>`
      ),
      'utf8'
    ),
  });

  const bookUuid = '8b8c04d2-81c1-4d0a-92a7-000000000081';
  const navPointsXml = `<navPoint id="np-cover" playOrder="1"><navLabel><text>Trang bìa</text></navLabel><content src="cover.xhtml"/></navPoint>
    <navPoint id="np-title" playOrder="2"><navLabel><text>Trang tên sách &amp; Lời nói đầu</text></navLabel><content src="title.xhtml"/></navPoint>
    <navPoint id="np-nav" playOrder="3"><navLabel><text>Mục lục</text></navLabel><content src="nav.xhtml"/></navPoint>
    <navPoint id="np-part1" playOrder="4">
      <navLabel><text>Thượng Kinh — Đạo Kinh (Chương 1–37)</text></navLabel>
      <content src="part1.xhtml"/>
      ${part1Ncx.join('\n      ')}
    </navPoint>
    <navPoint id="np-part2" playOrder="${4 + 37 + 1}">
      <navLabel><text>Hạ Kinh — Đức Kinh (Chương 38–81)</text></navLabel>
      <content src="part2.xhtml"/>
      ${part2Ncx.join('\n      ')}
    </navPoint>`;

  entries.push({
    name: 'OEBPS/toc.ncx',
    data: Buffer.from(
      buildTocNcx({ uuid: bookUuid, docTitle: 'Đạo Đức Kinh — Lão Tử', navPointsXml }),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/content.opf',
    data: Buffer.from(
      buildContentOpf({
        uuid: bookUuid,
        title: 'Đạo Đức Kinh',
        creator: 'Lão Tử',
        subjects: ['Triết học phương Đông', 'Đạo gia', 'Kinh điển cổ đại'],
        description:
          'Trọn bộ 81 chương Đạo Đức Kinh (Thượng kinh Đạo Kinh và Hạ kinh Đức Kinh) theo bản Vương Bật, kèm phiên âm Hán Việt, thơ minh họa, dịch nghĩa, điển tích, chú giải và 81 tranh thủy mặc.',
        manifest,
        spine,
      }),
      'utf8'
    ),
  });

  const outFile = path.join(OUT_DIR, 'Dao-Duc-Kinh-81-Chuong.epub');
  writeZip(outFile, entries);
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  fs.copyFileSync(outFile, path.join(DOCS_DIR, 'Dao-Duc-Kinh-81-Chuong.epub'));
  if (fs.existsSync(APK_DIR)) {
    fs.copyFileSync(outFile, path.join(APK_DIR, 'Dao-Duc-Kinh-81-Chuong.epub'));
  }
  return { file: outFile, bytes: fs.statSync(outFile).size, chapters: chapters.length };
}

async function buildZhuangziEpub() {
  const chapters = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/zhuangzi-chapters.json'), 'utf8'));
  const fulltexts = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/zhuangzi-fulltext.json'), 'utf8'));
  const fullMap = new Map(fulltexts.map((f) => [f.chapter, f]));

  const coverBuf = await renderBookCover({
    bgImagePath: path.join(ROOT, 'assets/zhuangzi-details/zz-01.webp'),
    topKicker: 'ĐẠO GIA KINH ĐIỂN',
    title: 'NAM HOA KINH',
    subtitle: 'Trọn Bộ 33 Thiên · Nội · Ngoại · Tạp · Bản Quách Tượng',
    author: 'Trang Tử',
    editionLine: 'LỤC BÁT · GIẢNG GIẢI · ĐIỂN TÍCH · NGUYÊN VĂN',
  });

  const entries = [
    { name: 'mimetype', data: Buffer.from('application/epub+zip', 'ascii'), store: true },
    { name: 'META-INF/container.xml', data: buildContainerXml() },
    { name: 'OEBPS/styles/book.css', data: Buffer.from(BOOK_CSS, 'utf8') },
    { name: 'OEBPS/images/cover.jpg', data: coverBuf, store: false },
  ];

  const manifest = [
    '<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>',
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="css" href="styles/book.css" media-type="text/css"/>',
    '<item id="cover-img" href="images/cover.jpg" media-type="image/jpeg" properties="cover-image"/>',
    '<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part1" href="part1.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part2" href="part2.xhtml" media-type="application/xhtml+xml"/>',
    '<item id="part3" href="part3.xhtml" media-type="application/xhtml+xml"/>',
  ];

  for (let i = 1; i <= chapters.length; i++) {
    const num = String(i).padStart(2, '0');
    const srcWebp = path.join(ROOT, 'assets/zhuangzi-details', `zz-${num}.webp`);
    const jpgBuf = await sharp(srcWebp)
      .resize(768, 768, { fit: 'cover' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const imgRel = `images/zz-${num}.jpg`;
    entries.push({ name: `OEBPS/${imgRel}`, data: jpgBuf, store: false });
    manifest.push(`<item id="img-${num}" href="${imgRel}" media-type="image/jpeg"/>`);
  }

  const spine = ['<itemref idref="cover"/>', '<itemref idref="title"/>', '<itemref idref="nav"/>'];
  const innerLinks = [];
  const outerLinks = [];
  const miscLinks = [];
  const innerNcx = [];
  const outerNcx = [];
  const miscNcx = [];
  let playOrder = 4;
  let part1PlayOrder = 4;
  let part2PlayOrder = 12;
  let part3PlayOrder = 28;
  let totalSections = 0;
  let totalAllusions = 0;

  for (const c of chapters) {
    const num = String(c.chapter).padStart(2, '0');
    if (c.chapter === 1) {
      spine.push('<itemref idref="part1"/>');
      part1PlayOrder = playOrder++;
    } else if (c.chapter === 8) {
      spine.push('<itemref idref="part2"/>');
      part2PlayOrder = playOrder++;
    } else if (c.chapter === 23) {
      spine.push('<itemref idref="part3"/>');
      part3PlayOrder = playOrder++;
    }

    const ft = fullMap.get(c.chapter);
    const sections = ft?.sections ?? [];
    totalSections += sections.length;
    totalAllusions += (c.allusions ?? []).length;

    const poemHtml = String(c.poem || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l, idx) => `<p class="${idx % 2 === 0 ? 'luc' : 'bat'}">${esc(l)}</p>`)
      .join('\n');

    const allusionsHtml = (c.allusions ?? [])
      .map(
        (al) => `<div class="allusion">
  <h4>${esc(al.title)} <span>(${esc(al.source)})</span></h4>
  ${paras(al.story)}
  <p class="noindent"><strong>Kết nối tư tưởng:</strong> ${esc(al.connection)}</p>
</div>`
      )
      .join('\n');

    const secHtml = sections
      .map(
        (sec, idx) => `<section class="fullsec">
  <h4>Tiết ${idx + 1}. ${esc(sec.heading)}</h4>
  ${sec.hanVietSnippet ? `<blockquote class="hv">${paras(sec.hanVietSnippet)}</blockquote>` : ''}
  ${paras(sec.text)}
</section>`
      )
      .join('\n');

    const notesHtml = c.notes?.length
      ? `<h3>Chiêm nghiệm</h3>\n<ul class="notes">${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
      : '';

    const body = `<article epub:type="chapter">
  <p class="kicker">${esc(c.sectionLabel)} · Thiên ${c.chapter} · ${esc(c.topic)}</p>
  <h1>Thiên ${c.chapter}. ${esc(c.title)}</h1>
  ${c.subtitle ? `<p class="subtitle">${esc(c.subtitle)}</p>` : ''}
  <figure class="illus">
    <img src="../images/zz-${num}.jpg" alt="Minh họa Thiên ${c.chapter}: ${esc(c.title)}" />
    ${c.illustrationCaption ? `<figcaption class="caption">${esc(c.illustrationCaption)}</figcaption>` : ''}
  </figure>
  <h3>Thơ lục bát đề từ</h3>
  <div class="poem-box">${poemHtml}</div>
  <h3>Hán Việt trích yếu</h3>
  <div class="hanviet-box">${paras(c.phonetic)}</div>
  <h3>Dịch nghĩa &amp; Giảng giải</h3>
  ${paras(c.translation)}
  ${allusionsHtml ? `<h3>Điển tích &amp; Ngụ ngôn</h3>\n${allusionsHtml}` : ''}
  ${ft ? `<h3>Nguyên văn dịch trọn thiên (${sections.length} tiết)</h3>\n${ft.intro ? `<p class="noindent"><em>${esc(ft.intro)}</em></p>` : ''}\n${secHtml}` : ''}
  ${notesHtml}
</article>`;

    const chapRel = `chapters/ch${num}.xhtml`;
    entries.push({
      name: `OEBPS/${chapRel}`,
      data: Buffer.from(xhtmlDoc(`Thiên ${c.chapter}. ${c.title}`, body, '../styles/book.css'), 'utf8'),
    });
    manifest.push(`<item id="ch-${num}" href="${chapRel}" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="ch-${num}"/>`);

    const label = `Thiên ${c.chapter}. ${c.title}`;
    const navLi = `<li><a href="${chapRel}">${esc(label)}</a></li>`;
    const ncxPoint = `<navPoint id="np-ch${num}" playOrder="${playOrder++}"><navLabel><text>${esc(label)}</text></navLabel><content src="${chapRel}"/></navPoint>`;
    if (c.section === 'noi-thien') {
      innerLinks.push(navLi);
      innerNcx.push(ncxPoint);
    } else if (c.section === 'ngoai-thien') {
      outerLinks.push(navLi);
      outerNcx.push(ncxPoint);
    } else {
      miscLinks.push(navLi);
      miscNcx.push(ncxPoint);
    }
  }

  entries.push({
    name: 'OEBPS/cover.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Bìa sách · Nam Hoa Kinh',
        `<div class="cover-page" epub:type="cover"><img src="images/cover.jpg" alt="Bìa sách Nam Hoa Kinh — Trang Tử" /></div>`
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/title.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Nam Hoa Kinh — Trang Tử',
        `<section class="titlepage" epub:type="titlepage">
  <p class="author">Trang Tử (Trang Chu)</p>
  <h1>Nam Hoa Kinh</h1>
  <p class="edition">Bản dịch Việt ngữ trọn bộ 33 thiên (Nội · Ngoại · Tạp thiên)</p>
  <hr class="ornament" />
  <div class="editorial-note">
    <p><em>Nam Hoa Kinh</em> (tức <em>Trang Tử</em>) là kiệt tác triết học và văn chương Đạo gia, dùng ngụ ngôn kỳ vĩ để khai mở cảnh giới tiêu dao tự tại, tề đồng vạn vật và thuận theo tự nhiên.</p>
    <p>Ấn bản hoàn chỉnh gồm trọn vẹn 7 Nội thiên (Thiên 1–7), 15 Ngoại thiên (Thiên 8–22) và 11 Tạp thiên (Thiên 23–33) đối chiếu theo bản Quách Tượng, với ${totalSections} tiết nguyên văn dịch mới, thơ lục bát đề từ, Hán Việt trích yếu, giảng giải tư tưởng, ${totalAllusions} điển tích chọn lọc và ${chapters.length} tranh thủy mặc.</p>
  </div>
</section>`
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/part1.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Nội Thiên · Thiên 1 – 7',
        buildPartXhtml(
          'Phần I · Thiên 1 – 7',
          'Nội Thiên',
          'Bảy thiên cốt lõi tương truyền do chính Trang Chu trước tác, bàn về tiêu dao, tề vật, dưỡng sinh, nhân gian, đức sung, đại tông sư và ứng đế vương.'
        )
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/part2.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Ngoại Thiên · Thiên 8 – 22',
        buildPartXhtml(
          'Phần II · Thiên 8 – 22',
          'Ngoại Thiên',
          'Mười lăm thiên khai triển tư tưởng Trang Tử vào đạo trị thân, thuận hóa sinh tử, nghệ thuật tinh thần và phê phán khuôn sáo.'
        )
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/part3.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Tạp Thiên · Thiên 23 – 33',
        buildPartXhtml(
          'Phần III · Thiên 23 – 33',
          'Tạp Thiên',
          'Mười một thiên cuối tổng kết ngụ ngôn Trang học, chuyện ẩn sĩ giữ tiết, thuật biện luận và thiên hạ đại đồng.'
        )
      ),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/nav.xhtml',
    data: Buffer.from(
      xhtmlDoc(
        'Mục lục · Nam Hoa Kinh',
        `<nav epub:type="toc" id="toc">
  <h1>Mục lục</h1>
  <ol>
    <li><a href="title.xhtml">Trang tên sách &amp; Lời nói đầu</a></li>
    <li>
      <a href="part1.xhtml">Nội Thiên (Thiên 1–7)</a>
      <ol>
        ${innerLinks.join('\n        ')}
      </ol>
    </li>
    <li>
      <a href="part2.xhtml">Ngoại Thiên (Thiên 8–22)</a>
      <ol>
        ${outerLinks.join('\n        ')}
      </ol>
    </li>
    <li>
      <a href="part3.xhtml">Tạp Thiên (Thiên 23–33)</a>
      <ol>
        ${miscLinks.join('\n        ')}
      </ol>
    </li>
  </ol>
</nav>
<nav epub:type="landmarks" id="landmarks" hidden="hidden">
  <h2>Điểm đánh dấu</h2>
  <ol>
    <li><a epub:type="cover" href="cover.xhtml">Bìa sách</a></li>
    <li><a epub:type="titlepage" href="title.xhtml">Trang tên sách</a></li>
    <li><a epub:type="toc" href="nav.xhtml">Mục lục</a></li>
    <li><a epub:type="bodymatter" href="part1.xhtml">Bắt đầu đọc</a></li>
  </ol>
</nav>`
      ),
      'utf8'
    ),
  });

  const bookUuid = '9c4e12a0-33b8-4e21-81a0-000000000033';
  const navPointsXml = `<navPoint id="np-cover" playOrder="1"><navLabel><text>Trang bìa</text></navLabel><content src="cover.xhtml"/></navPoint>
    <navPoint id="np-title" playOrder="2"><navLabel><text>Trang tên sách &amp; Lời nói đầu</text></navLabel><content src="title.xhtml"/></navPoint>
    <navPoint id="np-nav" playOrder="3"><navLabel><text>Mục lục</text></navLabel><content src="nav.xhtml"/></navPoint>
    <navPoint id="np-part1" playOrder="${part1PlayOrder}">
      <navLabel><text>Nội Thiên (Thiên 1–7)</text></navLabel>
      <content src="part1.xhtml"/>
      ${innerNcx.join('\n      ')}
    </navPoint>
    <navPoint id="np-part2" playOrder="${part2PlayOrder}">
      <navLabel><text>Ngoại Thiên (Thiên 8–22)</text></navLabel>
      <content src="part2.xhtml"/>
      ${outerNcx.join('\n      ')}
    </navPoint>
    <navPoint id="np-part3" playOrder="${part3PlayOrder}">
      <navLabel><text>Tạp Thiên (Thiên 23–33)</text></navLabel>
      <content src="part3.xhtml"/>
      ${miscNcx.join('\n      ')}
    </navPoint>`;

  entries.push({
    name: 'OEBPS/toc.ncx',
    data: Buffer.from(
      buildTocNcx({ uuid: bookUuid, docTitle: 'Nam Hoa Kinh — Trang Tử', navPointsXml }),
      'utf8'
    ),
  });

  entries.push({
    name: 'OEBPS/content.opf',
    data: Buffer.from(
      buildContentOpf({
        uuid: bookUuid,
        title: 'Nam Hoa Kinh',
        creator: 'Trang Tử (Trang Chu)',
        subjects: ['Triết học phương Đông', 'Đạo gia', 'Kinh điển cổ đại'],
        description:
          `Trọn bộ 33 thiên Nam Hoa Kinh (7 Nội thiên, 15 Ngoại thiên và 11 Tạp thiên) theo bản Quách Tượng, kèm ${chapters.length} tranh thủy mặc, thơ lục bát đề từ, Hán Việt trích yếu, dịch nghĩa – giảng giải, ${totalAllusions} điển tích và ${totalSections} tiết nguyên văn.`,
        manifest,
        spine,
      }),
      'utf8'
    ),
  });

  const outFile = path.join(OUT_DIR, 'Nam-Hoa-Kinh-33-Thien.epub');
  const staleOutFile = path.join(OUT_DIR, 'Nam-Hoa-Kinh-22-Thien.epub');
  if (fs.existsSync(staleOutFile)) fs.unlinkSync(staleOutFile);
  writeZip(outFile, entries);
  fs.mkdirSync(DOCS_DIR, { recursive: true });
  fs.copyFileSync(outFile, path.join(DOCS_DIR, 'Nam-Hoa-Kinh-33-Thien.epub'));
  if (fs.existsSync(APK_DIR)) {
    fs.copyFileSync(outFile, path.join(APK_DIR, 'Nam-Hoa-Kinh-33-Thien.epub'));
  }
  const oneDriveBooksDir = 'C:\\Users\\ASUS\\OneDrive\\Sach';
  if (fs.existsSync(oneDriveBooksDir)) {
    fs.copyFileSync(outFile, path.join(oneDriveBooksDir, 'Nam-Hoa-Kinh-33-Thien.epub'));
  }
  return { file: outFile, bytes: fs.statSync(outFile).size, chapters: chapters.length, sections: totalSections };
}

const tao = await buildTaoEpub();
const zz = await buildZhuangziEpub();
console.log(JSON.stringify({ tao, zz }, null, 2));
