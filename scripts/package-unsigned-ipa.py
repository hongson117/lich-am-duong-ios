"""Package the actual iphoneos archive with valid Bundle IDs, ad-hoc signatures, and standard ZIP headers."""
from pathlib import Path
import hashlib, json, os, plistlib, shutil, stat, subprocess, zipfile

MACH_O_MAGICS = {b'\xcf\xfa\xed\xfe', b'\xce\xfa\xed\xfe', b'\xca\xfe\xba\xbe', b'\xbe\xba\xfe\xca'}

def is_macho(path: Path) -> bool:
    if not path.is_file() or path.stat().st_size < 4:
        return False
    with path.open('rb') as f:
        return f.read(4) in MACH_O_MAGICS

def fix_bundle_identifiers(app_dir: Path) -> None:
    for plist_path in app_dir.rglob('Info.plist'):
        with plist_path.open('rb') as f:
            pl = plistlib.load(f)
        bid = pl.get('CFBundleIdentifier', '')
        changed = False
        if isinstance(bid, str) and bid.startswith('-pkg.'):
            pl['CFBundleIdentifier'] = 'org.cocoapods.' + bid[len('-pkg.'):]
            changed = True
        if plist_path == app_dir / 'Info.plist' and pl.get('UIDeviceFamily') != [1, 2]:
            pl['UIDeviceFamily'] = [1, 2]
            changed = True
        if changed:
            with plist_path.open('wb') as f:
                plistlib.dump(pl, f, fmt=plistlib.PlistFormat.FMT_BINARY)

def adhoc_sign_app(app_dir: Path) -> None:
    if shutil.which('codesign') is None:
        return
    for fw in sorted((app_dir / 'Frameworks').glob('*.framework')) if (app_dir / 'Frameworks').is_dir() else []:
        subprocess.run(['codesign', '--force', '--sign', '-', '--timestamp=none', str(fw)], check=True)
    for appex in sorted((app_dir / 'PlugIns').glob('*.appex')) if (app_dir / 'PlugIns').is_dir() else []:
        subprocess.run(['codesign', '--force', '--sign', '-', '--timestamp=none', str(appex)], check=True)
    subprocess.run(['codesign', '--force', '--sign', '-', '--timestamp=none', str(app_dir)], check=True)

def write_standard_ipa(payload_parent: Path, ipa_path: Path) -> None:
    with zipfile.ZipFile(ipa_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for p in sorted((payload_parent / 'Payload').rglob('*')):
            rel = p.relative_to(payload_parent).as_posix()
            if p.is_dir():
                zi = zipfile.ZipInfo(rel + '/')
                zi.create_system = 3
                zi.external_attr = (stat.S_IFDIR | 0o755) << 16
                zf.writestr(zi, b'', compress_type=zipfile.ZIP_STORED)
            else:
                data = p.read_bytes()
                zi = zipfile.ZipInfo(rel)
                zi.create_system = 3
                mode = 0o755 if is_macho(p) else 0o644
                zi.external_attr = (stat.S_IFREG | mode) << 16
                zi.compress_type = zipfile.ZIP_DEFLATED
                zf.writestr(zi, data, compress_type=zipfile.ZIP_DEFLATED)

root = Path(__file__).resolve().parent.parent
build = root / 'build'
applications = build / 'LichAmDuong.xcarchive/Products/Applications'
apps = list(applications.glob('*.app'))
if len(apps) != 1:
    raise SystemExit(f'Expected one archived app, found {len(apps)}')
app = apps[0]
with (app / 'Info.plist').open('rb') as f:
    info = plistlib.load(f)
if 'iPhoneOS' not in info.get('CFBundleSupportedPlatforms', []):
    raise SystemExit('This is not a physical-device iPhoneOS build')
executable = app / info['CFBundleExecutable']
if not executable.is_file():
    raise SystemExit('Missing native app executable')
architectures = subprocess.check_output(['lipo', '-archs', str(executable)], text=True).strip()
if 'arm64' not in architectures.split():
    raise SystemExit(f'Missing arm64 architecture: {architectures}')
manifest = json.loads((root / 'docs/ARTWORK-MANIFEST.json').read_text(encoding='utf-8'))
expected_art = {x['sha256'] for x in manifest['images']}
expected_thumbs = {x['thumbnailSHA256'] for x in manifest['images'] if x.get('thumbnailSHA256')}
bundled_webp = list(app.rglob('*.webp'))
bundled_hashes = {hashlib.sha256(p.read_bytes()).hexdigest() for p in bundled_webp}
if not expected_art.issubset(bundled_hashes) or not expected_thumbs.issubset(bundled_hashes):
    raise SystemExit('Some WebP artwork is missing from the compiled app')
detail_manifest = json.loads((root / 'docs/TAO-DETAIL-ARTWORK.json').read_text(encoding='utf-8'))
expected_details = {x['sha256'] for x in detail_manifest['images']}
if len(expected_details) != 81 or not expected_details.issubset(bundled_hashes):
    raise SystemExit('Some of the 81 detailed chapter illustrations are missing')
if manifest['runtimeLogo']['sha256'] not in bundled_hashes:
    raise SystemExit('Optimized runtime logo is missing')
zz_manifest = json.loads((root / 'docs/ZHUANGZI-ARTWORK-MANIFEST.json').read_text(encoding='utf-8'))
expected_zz = {x['detailSHA256'] for x in zz_manifest['images']} | {x['imageSHA256'] for x in zz_manifest['images']} | {x['thumbnailSHA256'] for x in zz_manifest['images']}
if not expected_zz.issubset(bundled_hashes):
    raise SystemExit('Some Nam Hoa Kinh WebP illustrations are missing from the compiled app')
expected_onnx = {'nam-minh-daogia-v1-fp16.onnx', 'thuc-doan-sach-hien-dai-fp16.onnx'}
found_onnx = [p.name for p in app.rglob('*.onnx')]
if not expected_onnx.issubset(set(found_onnx)):
    raise SystemExit(f'Missing ONNX voice models in compiled app: {found_onnx}')
expected_books = {'Dao-Duc-Kinh-81-Chuong.epub', 'Nam-Hoa-Kinh-22-Thien.epub'}
found_books = [p.name for p in app.rglob('*.epub')]
if not expected_books.issubset(set(found_books)):
    raise SystemExit(f'Missing bundled EPUB books in compiled app: {found_books}')
legacy = [str(p.relative_to(app)) for p in app.rglob('*') if p.suffix.lower() in {'.jpg', '.jpeg'}]
if legacy:
    raise SystemExit('Unexpected legacy JPEGs in compiled app: ' + repr(legacy[:5]))

# 1. Full build (with Widget extension)
full_root = build / 'ipa-full'
if full_root.exists():
    shutil.rmtree(full_root)
(full_root / 'Payload').mkdir(parents=True, exist_ok=True)
full_app = full_root / 'Payload' / app.name
subprocess.run(['ditto', str(app), str(full_app)], check=True)
fix_bundle_identifiers(full_app)
adhoc_sign_app(full_app)
ipa = build / 'Lich-Am-Duong-unsigned.ipa'
write_standard_ipa(full_root, ipa)

# 2. Sideload build (without Widget extension, universal compatibility with KSign/ESign/Feather/iloader/Sideloadly)
sideload_root = build / 'ipa-sideload'
if sideload_root.exists():
    shutil.rmtree(sideload_root)
(sideload_root / 'Payload').mkdir(parents=True, exist_ok=True)
sideload_app = sideload_root / 'Payload' / app.name
subprocess.run(['ditto', str(app), str(sideload_app)], check=True)
if (sideload_app / 'PlugIns').exists():
    shutil.rmtree(sideload_app / 'PlugIns')
fix_bundle_identifiers(sideload_app)
adhoc_sign_app(sideload_app)
sideload_ipa = build / 'Lich-Am-Duong-Sideload.ipa'
write_standard_ipa(sideload_root, sideload_ipa)

digest = hashlib.sha256(ipa.read_bytes()).hexdigest()
sideload_digest = hashlib.sha256(sideload_ipa.read_bytes()).hexdigest()
(build / 'SHA256SUMS.txt').write_text(
    f'{sideload_digest}  {sideload_ipa.name}\n{digest}  {ipa.name}\n',
    encoding='utf-8',
)
result = {
    'name': info.get('CFBundleDisplayName', info.get('CFBundleName')),
    'bundleIdentifier': info['CFBundleIdentifier'],
    'version': info['CFBundleShortVersionString'],
    'buildNumber': info['CFBundleVersion'],
    'platform': info['CFBundleSupportedPlatforms'],
    'architectures': architectures,
    'signing': 'ad-hoc signed — ready for KSign, ESign, Feather, Sideloadly, iloader, or TrollStore',
    'extensions': [p.name for p in (app / 'PlugIns').glob('*.appex')],
    'sha256': digest,
    'sizeBytes': ipa.stat().st_size,
    'sideloadIpa': sideload_ipa.name,
    'sideloadSha256': sideload_digest,
    'sideloadSizeBytes': sideload_ipa.stat().st_size,
    'commit': os.environ.get('GITHUB_SHA'),
    'artworkFormat': 'webp',
    'verifiedIllustrations': len(expected_art),
    'verifiedThumbnails': len(expected_thumbs),
    'verifiedZhuangziArt': len(zz_manifest['images']),
    'bundledOnnxModels': sorted(set(found_onnx)),
    'bundledEpubBooks': sorted(set(found_books)),
    'bundledWebPBytes': sum(p.stat().st_size for p in bundled_webp),
}
(build / 'IPA-INFO.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(result, ensure_ascii=False, indent=2))
