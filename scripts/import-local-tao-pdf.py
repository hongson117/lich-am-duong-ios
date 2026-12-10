"""Prepare a user-owned PDF for local reading. Does not upload or publish content.

Usage: python -X utf8 scripts/import-local-tao-pdf.py PATH_TO_PDF
Requires pypdf. Recognizes the user's 329-page Nhân Tử Nguyễn Văn Thọ edition.
"""
from pathlib import Path
import argparse, hashlib, json, re, shutil, unicodedata
from pypdf import PdfReader

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('pdf', type=Path)
args = parser.parse_args()
source = args.pdf.resolve(strict=True)
root = Path(__file__).resolve().parent.parent
reader = PdfReader(source)
groups, page_ranges = {}, {}
for page_number, page in enumerate(reader.pages, 1):
    text = unicodedata.normalize('NFC', page.extract_text()).replace('\xa0', ' ')
    match = re.search(r'nhantu.net/TonGiao/DaoDucKinh/DDK(\d{2})\.htm', text)
    if not match:
        continue
    chapter = int(match[1])
    clean = '\n'.join(line for line in text.splitlines() if 'nhantu.net/' not in line and 'thuviensach.vn' not in line)
    groups[chapter] = groups.get(chapter, '') + '\n' + clean
    page_ranges.setdefault(chapter, []).append(page_number)

def clean_prose(raw):
    raw = re.sub(r'\[\d+\]', '', raw)
    return re.sub(r'\s+(\d+[.]?)\s+', r'\n\1 ', re.sub(r'\s+', ' ', raw).strip())

def clean_poetry(raw):
    raw = re.sub(r'\[\d+\]', '', raw)
    return '\n'.join(re.sub(r'\s+', ' ', line).strip() for line in raw.splitlines() if line.strip())

phonetics, translations = [], []
for chapter in range(1, 82):
    body = groups.get(chapter, '')
    phonetic = re.search(r'Phiên âm\s*:(.*?)(?:Dịch\s+(?:xuôi|nghĩa|thơ)\s*:|BÌNH GIẢNG)', body, re.S | re.I)
    prose = re.search(r'Dịch\s+(?:xuôi|nghĩa)\s*:(.*?)(?:Dịch\s+thơ\s*:|BÌNH GIẢNG)', body, re.S | re.I)
    poetry = re.search(r'Dịch\s+thơ\s*:(.*?)(?:BÌNH GIẢNG|CHÚ THÍCH)', body, re.S | re.I)
    if not all((phonetic, prose, poetry)):
        raise SystemExit(f'Chapter {chapter} is missing or ambiguous. No project data has been changed.')
    text = clean_prose(phonetic[1]).replace('*', '')
    translation = {'chapter': chapter, 'translator': 'Nhân Tử Nguyễn Văn Thọ', 'prose': clean_prose(prose[1]), 'poetry': clean_poetry(poetry[1]), 'source': f'PDF do người dùng cung cấp · chương {chapter} · trang {page_ranges[chapter][0]}–{page_ranges[chapter][-1]}', 'rights': 'unverified-local-only'}
    if re.search(r'[\u3400-\u9fff]', text + translation['prose'] + translation['poetry']):
        raise SystemExit(f'Unexpected Chinese text in chapter {chapter}. No project data has been changed.')
    phonetics.append({'chapter': chapter, 'phonetic': text, 'source': f'https://nhantu.net/TonGiao/DaoDucKinh/DDK{chapter:02}.htm'})
    translations.append(translation)

# Validate the entire book before writing any runtime content.
private = root / 'art-originals/private-content'
private.mkdir(parents=True, exist_ok=True)
def save(path, data): path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
save(root / 'src/data/tao-phonetics.json', phonetics)
save(root / 'src/data/tao-translations.local.json', translations)
save(private / 'translations.local.json', translations)
destination = private / source.name
if destination.resolve() != source:
    shutil.copy2(source, destination)
save(private / 'source-manifest.json', {'source': str(source), 'sha256': hashlib.sha256(source.read_bytes()).hexdigest(), 'pages': len(reader.pages), 'chapters': 81, 'prose': 81, 'poetry': 81, 'distribution': 'local-only per user instruction; no public repository or public build', 'pageRanges': page_ranges})
print('Prepared 81 chapters for local reading. Modern translations and PDF remain ignored by Git.')
