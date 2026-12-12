import { Text } from './Typography';
import React, { useState } from 'react';
import { View, Pressable, Linking, Platform, useWindowDimensions } from 'react-native';
import { ImageBackground, Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { chapterArtwork, villageArtwork } from '../data/artwork';
import { zhuangziArtwork } from '../data/zhuangzi-artwork';
import { ZHUANGZI_SOURCE } from '../data/quotes';
import { todayVietnam } from '../lib/calendar';
import {
  Chapter,
  PersonalData,
  ZhuangziChapter,
  ZhuangziSection,
  chapters,
  getZhuangziFullText,
  searchChapters,
  searchZhuangziChapters,
  zhuangziChapters,
  zhuangziFullText,
} from '../lib/personal';
import { BundledBookFilename, extractBundledEpub } from '../native/onnxTts';
import { C, Card, Icon, Button, Chip, Field, Sheet, s } from './UI';
import { ChapterContent } from './TaoChapterContent';
import { ZhuangziChapterContent } from './ZhuangziChapterContent';

const TAO_TOPICS = ['', 'Buông bỏ', 'Lãnh đạo', 'Đối nhân xử thế', 'Tĩnh tâm', 'Sống giản dị', 'Tự nhận thức'];
const ZHUANGZI_TOPICS = ['', 'Tự tại', 'Nhìn đa chiều', 'Dưỡng sinh', 'Ứng xử', 'Thuận tự nhiên', 'Vô dụng hữu dụng'];

export function MindfulnessScreen({
  personal,
  initialBook = 'tao',
  onChapter,
  onZhuangziChapter,
  onOpenBookReader,
}: {
  personal: PersonalData;
  initialBook?: 'tao' | 'zhuangzi' | 'books';
  onChapter: (c: Chapter) => void;
  onZhuangziChapter: (c: ZhuangziChapter) => void;
  onOpenBookReader: (book: 'tao' | 'zhuangzi') => void;
}) {
  const { width } = useWindowDimensions();
  const isWide = width >= 840;
  const [book, setBook] = useState<'tao' | 'zhuangzi' | 'books'>(initialBook);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState('');
  const [zzSection, setZzSection] = useState<'' | ZhuangziSection>('');
  const [favorites, setFavorites] = useState(false);
  const [epubBusy, setEpubBusy] = useState<BundledBookFilename | null>(null);
  const [epubNotice, setEpubNotice] = useState('');

  const zzAllusionCount = zhuangziChapters.reduce((sum, c) => sum + c.allusions.length, 0);
  const zzSectionCount = zhuangziFullText.reduce((sum, c) => sum + c.sections.length, 0);

  const taoResult = book === 'tao' ? searchChapters(search, topic, favorites, personal) : [];
  const zzResult =
    book === 'zhuangzi'
      ? searchZhuangziChapters(search, zzSection, topic, favorites, personal)
      : [];

  const switchBook = (nextBook: 'tao' | 'zhuangzi' | 'books') => {
    if (nextBook === book) return;
    setBook(nextBook);
    setTopic('');
    setZzSection('');
    setSearch('');
  };

  const handleShareEpub = async (fileName: BundledBookFilename, title: string) => {
    if (epubBusy) return;
    setEpubBusy(fileName);
    setEpubNotice('');
    try {
      const uri = await extractBundledEpub(fileName);
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        setEpubNotice(`Đã bung file tại ${uri}.`);
        return;
      }
      await Sharing.shareAsync(uri, {
        mimeType: 'application/epub+zip',
        dialogTitle: `Mở hoặc lưu ${title} (EPUB)`,
        UTI: 'org.idpf.epub-container',
      });
    } catch (err) {
      setEpubNotice(
        err instanceof Error
          ? err.message
          : Platform.OS === 'web'
            ? 'Xuất file EPUB sẵn có hoạt động trên ứng dụng Android.'
            : 'Chưa mở được tệp EPUB.'
      );
    } finally {
      setEpubBusy(null);
    }
  };

  return (
    <>
      <View style={{ gap: 7 }}>
        <Text style={s.eyebrow}>
          {book === 'tao'
            ? 'ĐẠO ĐỨC KINH · LÃO TỬ'
            : book === 'zhuangzi'
              ? 'NAM HOA KINH · TRANG TỬ'
              : 'THƯ VIỆN SÁCH ĐỌC & EPUB'}
        </Text>
        <Text style={s.title}>
          {book === 'tao'
            ? 'Một khoảng tĩnh tâm.'
            : book === 'zhuangzi'
              ? 'Rong chơi tự tại.'
              : 'Đọc trọn hai bộ sách.'}
        </Text>
        <Text style={s.body}>
          {book === 'tao'
            ? '81 chương. Một hành trình trở về với mình.'
            : book === 'zhuangzi'
              ? '33 thiên trọn bộ (7 Nội · 15 Ngoại · 11 Tạp thiên). Ngụ ngôn sâu sắc, thơ 8 câu & nguyên văn dịch mới.'
              : 'Đọc liền mạch ngay trong ứng dụng hoặc mở/lưu thẳng 2 tệp EPUB kèm đầy đủ tranh minh họa.'}
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          backgroundColor: '#E5EBDC',
          borderRadius: 16,
          padding: 4,
          gap: 4,
        }}
      >
        <Pressable
          testID="book-tab-tao"
          accessibilityRole="button"
          accessibilityState={{ selected: book === 'tao' }}
          onPress={() => switchBook('tao')}
          style={{
            flex: 1,
            paddingVertical: 11,
            paddingHorizontal: 6,
            borderRadius: 12,
            backgroundColor: book === 'tao' ? C.green : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: book === 'tao' ? '#FFFFFF' : C.green }}>
            Đạo Đức Kinh (81)
          </Text>
        </Pressable>
        <Pressable
          testID="book-tab-zhuangzi"
          accessibilityRole="button"
          accessibilityState={{ selected: book === 'zhuangzi' }}
          onPress={() => switchBook('zhuangzi')}
          style={{
            flex: 1,
            paddingVertical: 11,
            paddingHorizontal: 6,
            borderRadius: 12,
            backgroundColor: book === 'zhuangzi' ? C.green : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: book === 'zhuangzi' ? '#FFFFFF' : C.green }}>
            Nam Hoa Kinh ({zhuangziChapters.length})
          </Text>
        </Pressable>
        <Pressable
          testID="book-tab-books"
          accessibilityRole="button"
          accessibilityState={{ selected: book === 'books' }}
          onPress={() => switchBook('books')}
          style={{
            flex: 1,
            paddingVertical: 11,
            paddingHorizontal: 6,
            borderRadius: 12,
            backgroundColor: book === 'books' ? C.green : 'transparent',
            alignItems: 'center',
          }}
        >
          <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: book === 'books' ? '#FFFFFF' : C.green }}>
            Sách đọc (EPUB)
          </Text>
        </Pressable>
      </View>

      {book === 'books' ? (
        <>
          {!!epubNotice && (
            <Card style={{ backgroundColor: C.peach }}>
              <Text style={s.body}>{epubNotice}</Text>
            </Card>
          )}
          <View style={isWide ? { flexDirection: 'row', gap: 18, alignItems: 'stretch' } : { gap: 17 }}>
          <Card testID="epub-card-tao" style={isWide ? { flex: 1, justifyContent: 'space-between' } : undefined}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Image source={chapterArtwork(1).thumbnail} style={{ width: 72, height: 72, borderRadius: 14 }} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[s.eyebrow, { color: C.gold }]}>SÁCH KINH ĐIỂN · LÃO TỬ</Text>
                <Text style={s.sectionTitle}>Đạo Đức Kinh (81 chương)</Text>
                <Text style={s.small}>
                  Đủ 81 tranh minh họa, bản Vương Bật, thơ, dịch nghĩa, điển tích & chú giải Ngô Tất Tố – Nguyễn Đức Tịnh.
                </Text>
              </View>
            </View>
            <View style={s.wrap}>
              <Chip>Đang đọc: Chương {personal.readingProgress?.tao ?? 1}/81</Chip>
              <Chip color={C.gold} bg="#FAF1DC">EPUB có tranh minh họa</Chip>
            </View>
            <Button icon="book-outline" onPress={() => onOpenBookReader('tao')}>
              Đọc ngay trong app
            </Button>
            <Button
              secondary
              icon="share-outline"
              disabled={epubBusy !== null}
              onPress={() => {
                void handleShareEpub('Dao-Duc-Kinh-81-Chuong.epub', 'Đạo Đức Kinh (81 chương)');
              }}
            >
              {epubBusy === 'Dao-Duc-Kinh-81-Chuong.epub'
                ? 'Đang chuẩn bị file EPUB…'
                : 'Mở / Lưu file EPUB (81 chương)'}
            </Button>
          </Card>

          <Card testID="epub-card-zhuangzi" style={isWide ? { flex: 1, justifyContent: 'space-between' } : undefined}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <Image source={zhuangziArtwork(1).thumbnail} style={{ width: 72, height: 72, borderRadius: 14 }} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[s.eyebrow, { color: C.gold }]}>SÁCH KINH ĐIỂN · TRANG TỬ</Text>
                <Text style={s.sectionTitle}>Nam Hoa Kinh ({zhuangziChapters.length} thiên)</Text>
                <Text style={s.small}>
                  Đủ 7 Nội thiên + 15 Ngoại thiên + 11 Tạp thiên ({zzSectionCount} tiết nguyên văn dịch mới), {zhuangziChapters.length} tranh thủy mặc, 8 câu lục bát & {zzAllusionCount} điển tích.
                </Text>
              </View>
            </View>
            <View style={s.wrap}>
              <Chip>Đang đọc: Thiên {personal.readingProgress?.zhuangzi ?? 1}/{zhuangziChapters.length}</Chip>
              <Chip color={C.gold} bg="#FAF1DC">EPUB có tranh minh họa</Chip>
            </View>
            <Button icon="book-outline" onPress={() => onOpenBookReader('zhuangzi')}>
              Đọc ngay trong app
            </Button>
            <Button
              secondary
              icon="share-outline"
              disabled={epubBusy !== null}
              onPress={() => {
                void handleShareEpub('Nam-Hoa-Kinh-33-Thien.epub', 'Nam Hoa Kinh (33 thiên)');
              }}
            >
              {epubBusy === 'Nam-Hoa-Kinh-33-Thien.epub'
                ? 'Đang chuẩn bị file EPUB…'
                : 'Mở / Lưu file EPUB (33 thiên)'}
            </Button>
          </Card>
          </View>
          <Text style={s.small}>
            Gợi ý: Trên Samsung Galaxy Tab hoặc điện thoại Android, bạn có thể mở trực tiếp tệp EPUB bằng ReadEra, Moon+ Reader hoặc Google Play Books để đọc theo kiểu sách điện tử chuyên dụng.
          </Text>
        </>
      ) : (
        <>

      <ImageBackground
        imageStyle={{ width: '100%', height: '100%' }}
        source={villageArtwork(todayVietnam(), book === 'tao' ? 14 : 7).image}
        style={{ height: 150, borderRadius: 24, overflow: 'hidden', justifyContent: 'flex-end' }}
      >
        <LinearGradient
          colors={['#173E3400', '#173E34EE']}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <Text style={{ color: '#fff', fontSize: 21, lineHeight: 28, fontWeight: '500', padding: 20 }}>
          {book === 'tao'
            ? '“Cái thiện cao nhất\ngiống như nước.”'
            : '“Trời đất cùng ta sinh,\nvạn vật với ta làm một.”'}
        </Text>
      </ImageBackground>

      <Field
        label={book === 'tao' ? 'Tìm chương hoặc chủ đề' : 'Tìm thiên, ngụ ngôn hoặc chủ đề'}
        value={search}
        onChangeText={setSearch}
        placeholder={
          book === 'tao'
            ? 'Buông bỏ, lãnh đạo, biết đủ…'
            : 'Tiêu dao, bào đinh, hồ điệp, ếch đáy giếng…'
        }
      />

      {book === 'zhuangzi' && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {(
            [
              ['', 'Tất cả (33)', 'zz-section-all'],
              ['noi-thien', 'Nội (7)', 'zz-section-noi'],
              ['ngoai-thien', 'Ngoại (15)', 'zz-section-ngoai'],
              ['tap-thien', 'Tạp (11)', 'zz-section-tap'],
            ] as ['' | ZhuangziSection, string, string][]
          ).map(([sec, label, tid]) => (
            <Pressable
              key={tid}
              testID={tid}
              accessibilityRole="button"
              accessibilityState={{ selected: zzSection === sec }}
              onPress={() => setZzSection(sec)}
              style={{
                flex: 1,
                paddingVertical: 10,
                paddingHorizontal: 4,
                borderRadius: 14,
                backgroundColor: zzSection === sec ? C.ink : '#E8EEE2',
                alignItems: 'center',
              }}
            >
              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: zzSection === sec ? '#FFFFFF' : C.ink }}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={s.wrap}>
        {(book === 'tao' ? TAO_TOPICS : ZHUANGZI_TOPICS).map(t => (
          <Pressable
            key={t || 'all'}
            accessibilityRole="button"
            accessibilityState={{ selected: topic === t }}
            aria-pressed={topic === t}
            onPress={() => setTopic(t)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 20,
              backgroundColor: topic === t ? C.green : C.pale,
            }}
          >
            <Text style={{ color: topic === t ? '#fff' : C.green, fontSize: 12 }}>{t || 'Tất cả'}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel="Chỉ hiện bài đã đánh dấu"
        accessibilityState={{ checked: favorites }}
        aria-checked={favorites}
        onPress={() => setFavorites(!favorites)}
        style={[s.row, { justifyContent: 'flex-start', paddingVertical: 8 }]}
      >
        <Icon name={favorites ? 'bookmark' : 'bookmark-outline'} size={20} color={C.green} />
        <Text style={s.bodyStrong}>
          Đã đánh dấu (
          {book === 'tao' ? personal.favorites.length : (personal.zhuangziFavorites ?? []).length})
        </Text>
      </Pressable>

      {book === 'tao' ? (
        <>
          <Text style={s.small}>{taoResult.length} chương · Phiên âm Hán Việt · Thơ, Dịch nghĩa & Điển tích</Text>
          {taoResult.length === 0 && (
            <Card>
              <Text style={s.body}>Chưa có chương phù hợp. Thử chủ đề khác hoặc đánh dấu chương bạn muốn đọc lại.</Text>
            </Card>
          )}
          <View style={isWide ? { flexDirection: 'row', flexWrap: 'wrap', gap: 14 } : { gap: 17 }}>
          {taoResult.map(c => (
            <Pressable
              key={c.chapter}
              accessibilityRole="button"
              accessibilityLabel={`Mở chương ${c.chapter}: ${c.title}`}
              onPress={() => onChapter(c)}
              style={isWide ? { width: '48.8%' } : undefined}
            >
              <Card>
                <View style={s.row}>
                  <Image source={chapterArtwork(c.chapter).thumbnail} style={{ width: 52, height: 52, borderRadius: 12 }} />
                  <Text style={[s.eyebrow, { color: C.gold }]}>CHƯƠNG {String(c.chapter).padStart(2, '0')}</Text>
                  <Icon
                    name={personal.favorites.includes(c.chapter) ? 'bookmark' : 'arrow-forward'}
                    size={18}
                    color={C.green}
                  />
                </View>
                <Text style={[s.sectionTitle, { fontSize: 20 }]}>{c.title}</Text>
                <Text style={s.body}>{c.poem}</Text>
                <View style={s.row}>
                  <Chip>{c.topic}</Chip>
                  {!!personal.notes[c.chapter] && <Text style={s.small}>Có ghi chú riêng</Text>}
                </View>
              </Card>
            </Pressable>
          ))}
          </View>
        </>
      ) : (
        <>
          <Text style={s.small}>
            {zzResult.length} thiên · Thơ 8 câu lục bát · Hán Việt · Giảng giải, Điển tích & Nguyên văn
          </Text>
          {zzResult.length === 0 && (
            <Card>
              <Text style={s.body}>Chưa có thiên phù hợp. Thử bỏ lọc hoặc tìm theo tên ngụ ngôn khác.</Text>
            </Card>
          )}
          <View style={isWide ? { flexDirection: 'row', flexWrap: 'wrap', gap: 14 } : { gap: 17 }}>
          {zzResult.map(c => {
            const poemPreview = c.poem.split('\n').slice(0, 2).join('\n');
            const isFav = (personal.zhuangziFavorites ?? []).includes(c.chapter);
            const hasNote = !!(personal.zhuangziNotes ?? {})[String(c.chapter)];
            return (
              <Pressable
                key={c.chapter}
                testID={`zhuangzi-card-${c.chapter}`}
                accessibilityRole="button"
                accessibilityLabel={`Mở thiên ${c.chapter}: ${c.title}`}
                onPress={() => onZhuangziChapter(c)}
                style={isWide ? { width: '48.8%' } : undefined}
              >
                <Card>
                  <View style={s.row}>
                    <Image
                      source={zhuangziArtwork(c.chapter).thumbnail}
                      style={{ width: 54, height: 54, borderRadius: 12 }}
                    />
                    <Text style={[s.eyebrow, { color: C.gold, flex: 1, marginLeft: 10 }]}>
                      {c.sectionLabel.toUpperCase()} {String(c.chapter).padStart(2, '0')} · {c.title.toUpperCase()}
                    </Text>
                    <Icon name={isFav ? 'bookmark' : 'arrow-forward'} size={18} color={C.green} />
                  </View>
                  <Text style={[s.sectionTitle, { fontSize: 19 }]}>{c.subtitle}</Text>
                  <Text style={s.body}>{poemPreview}</Text>
                  <View style={s.row}>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      <Chip>{c.topic}</Chip>
                      <Text style={s.small}>{c.allusions.length} điển tích</Text>
                    </View>
                    {hasNote && <Text style={s.small}>Có ghi chú riêng</Text>}
                  </View>
                </Card>
              </Pressable>
            );
          })}
          </View>
        </>
      )}
        </>
      )}
    </>
  );
}

export function ChapterReader({
  chapter,
  personal,
  onChange,
  onClose,
  onSelectChapter,
}: {
  chapter: Chapter;
  personal: PersonalData;
  onChange: (f: (p: PersonalData) => PersonalData) => Promise<void>;
  onClose: () => void;
  onSelectChapter?: (c: Chapter) => void;
}) {
  const savedNote = personal.notes[chapter.chapter] ?? '';
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [msgState, setMsgState] = useState<{ chapter: number; text: string } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [pendingChapter, setPendingChapter] = useState<Chapter | null>(null);

  const note = drafts[chapter.chapter] ?? savedNote;
  const message = msgState?.chapter === chapter.chapter ? msgState.text : '';
  const setNote = (v: string) => setDrafts(prev => ({ ...prev, [chapter.chapter]: v }));
  const setMessage = (text: string) => setMsgState(text ? { chapter: chapter.chapter, text } : null);

  const changed = note !== savedNote;
  const prevChapter = chapter.chapter > 1 ? chapters[chapter.chapter - 2] : null;
  const nextChapter = chapter.chapter < 81 ? chapters[chapter.chapter] : null;
  const applyChapter = (target: Chapter) => {
    setDrafts(prev => {
      const next = { ...prev };
      delete next[chapter.chapter];
      return next;
    });
    setMsgState(null);
    setConfirmClose(false);
    setPendingChapter(null);
    onSelectChapter?.(target);
  };
  const switchChapter = (target: Chapter | null) => {
    if (!target || busy || !onSelectChapter) return;
    if (changed) {
      setPendingChapter(target);
      setConfirmClose(true);
    } else applyChapter(target);
  };
  const bookmark = async () => {
    setBusy(true);
    try {
      await onChange(p => ({
        ...p,
        favorites: p.favorites.includes(chapter.chapter)
          ? p.favorites.filter(x => x !== chapter.chapter)
          : [...p.favorites, chapter.chapter],
      }));
    } catch {
      setMessage('Chưa lưu được đánh dấu.');
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      await onChange(p => ({ ...p, notes: { ...p.notes, [chapter.chapter]: note } }));
      setMessage('Đã lưu ghi chú riêng của bạn.');
      return true;
    } catch {
      setMessage('Chưa lưu được, vui lòng thử lại.');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet
      visible
      title={`Chương ${chapter.chapter} · ${chapter.title}`}
      dismissOnBackdrop={false}
      onClose={() => {
        if (!busy) {
          if (changed) {
            setPendingChapter(null);
            setConfirmClose(true);
          } else onClose();
        }
      }}
    >
      {onSelectChapter && (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Button
              secondary
              icon="chevron-back"
              disabled={busy || !prevChapter}
              onPress={() => switchChapter(prevChapter)}
            >
              {prevChapter ? `Chương ${prevChapter.chapter}` : 'Đầu sách'}
            </Button>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              secondary
              icon="chevron-forward"
              disabled={busy || !nextChapter}
              onPress={() => switchChapter(nextChapter)}
            >
              {nextChapter ? `Chương ${nextChapter.chapter}` : 'Cuối sách'}
            </Button>
          </View>
        </View>
      )}
      <Button
        secondary
        icon={personal.favorites.includes(chapter.chapter) ? 'bookmark' : 'bookmark-outline'}
        disabled={busy}
        onPress={() => {
          void bookmark();
        }}
      >
        {personal.favorites.includes(chapter.chapter) ? 'Đã đánh dấu chương này' : 'Đánh dấu để đọc lại'}
      </Button>
      <ChapterContent chapter={chapter} onSelectChapter={applyChapter} />
      <Field
        label="Ghi chú chiêm nghiệm của bạn"
        value={note}
        onChangeText={v => {
          setNote(v);
          setMessage('');
        }}
        multiline
        placeholder="Câu này gợi cho mình điều gì? Mình muốn thực hành ra sao?"
        maxLength={10000}
      />
      <Button
        icon="checkmark"
        onPress={() => {
          void save();
        }}
        disabled={busy}
      >
        Lưu ghi chú
      </Button>
      {!!message && (
        <Text accessibilityRole="alert" style={s.bodyStrong}>
          {message}
        </Text>
      )}
      <Text style={s.small}>
        Ghi chú chỉ lưu trên thiết bị. Bản sao lưu trong Tiện ích bao gồm cả ghi chú và chương đã đánh dấu.
      </Text>
      <Button
        secondary
        onPress={() => {
          void Linking.openURL(chapter.source).catch(() => setMessage('Không mở được trang nguồn.'));
        }}
      >
        Đối chiếu nguyên văn Vương Bật (Chương {chapter.chapter})
      </Button>
      {confirmClose && (
        <Card>
          <Text style={s.bodyStrong}>Ghi chú có thay đổi chưa lưu.</Text>
          <Button
            disabled={busy}
            onPress={() => {
              void save().then(ok => {
                if (ok) {
                  if (pendingChapter) applyChapter(pendingChapter);
                  else onClose();
                }
              });
            }}
          >
            {pendingChapter ? 'Lưu rồi chuyển chương' : 'Lưu trước khi đóng'}
          </Button>
          <Button
            secondary
            disabled={busy}
            onPress={() => {
              if (pendingChapter) applyChapter(pendingChapter);
              else onClose();
            }}
          >
            {pendingChapter ? 'Bỏ thay đổi và chuyển chương' : 'Bỏ thay đổi và đóng'}
          </Button>
          <Button
            secondary
            disabled={busy}
            onPress={() => {
              setConfirmClose(false);
              setPendingChapter(null);
            }}
          >
            Tiếp tục viết
          </Button>
        </Card>
      )}
    </Sheet>
  );
}

export function ZhuangziChapterReader({
  chapter,
  personal,
  onChange,
  onClose,
  onSelectChapter,
}: {
  chapter: ZhuangziChapter;
  personal: PersonalData;
  onChange: (f: (p: PersonalData) => PersonalData) => Promise<void>;
  onClose: () => void;
  onSelectChapter?: (c: ZhuangziChapter) => void;
}) {
  const existingNote = (personal.zhuangziNotes ?? {})[String(chapter.chapter)] ?? '';
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [msgState, setMsgState] = useState<{ chapter: number; text: string } | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [pendingChapter, setPendingChapter] = useState<ZhuangziChapter | null>(null);

  const note = drafts[chapter.chapter] ?? existingNote;
  const message = msgState?.chapter === chapter.chapter ? msgState.text : '';
  const setNote = (v: string) => setDrafts(prev => ({ ...prev, [chapter.chapter]: v }));
  const setMessage = (text: string) => setMsgState(text ? { chapter: chapter.chapter, text } : null);

  const changed = note !== existingNote;
  const prevChapter = chapter.chapter > 1 ? zhuangziChapters[chapter.chapter - 2] : null;
  const nextChapter = chapter.chapter < zhuangziChapters.length ? zhuangziChapters[chapter.chapter] : null;
  const favs = personal.zhuangziFavorites ?? [];
  const isFav = favs.includes(chapter.chapter);
  const fulltext = getZhuangziFullText(chapter.chapter);

  const applyChapter = (target: ZhuangziChapter) => {
    setDrafts(prev => {
      const next = { ...prev };
      delete next[chapter.chapter];
      return next;
    });
    setMsgState(null);
    setConfirmClose(false);
    setPendingChapter(null);
    onSelectChapter?.(target);
  };

  const switchChapter = (target: ZhuangziChapter | null) => {
    if (!target || busy || !onSelectChapter) return;
    if (changed) {
      setPendingChapter(target);
      setConfirmClose(true);
    } else applyChapter(target);
  };

  const bookmark = async () => {
    setBusy(true);
    try {
      await onChange(p => {
        const cur = p.zhuangziFavorites ?? [];
        const nextFav = cur.includes(chapter.chapter)
          ? cur.filter(x => x !== chapter.chapter)
          : [...cur, chapter.chapter];
        return { ...p, zhuangziFavorites: nextFav };
      });
    } catch {
      setMessage('Chưa lưu được đánh dấu.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await onChange(p => ({
        ...p,
        zhuangziNotes: { ...(p.zhuangziNotes ?? {}), [String(chapter.chapter)]: note },
      }));
      setMessage('Đã lưu ghi chú riêng của bạn.');
      return true;
    } catch {
      setMessage('Chưa lưu được, vui lòng thử lại.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible
      title={`${chapter.sectionLabel} ${chapter.chapter} · ${chapter.title}`}
      dismissOnBackdrop={false}
      onClose={() => {
        if (!busy) {
          if (changed) {
            setPendingChapter(null);
            setConfirmClose(true);
          } else onClose();
        }
      }}
    >
      {onSelectChapter && (
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Button
              secondary
              icon="chevron-back"
              disabled={busy || !prevChapter}
              onPress={() => switchChapter(prevChapter)}
            >
              {prevChapter ? `Thiên ${prevChapter.chapter}` : 'Đầu sách'}
            </Button>
          </View>
          <View style={{ flex: 1 }}>
            <Button
              secondary
              icon="chevron-forward"
              disabled={busy || !nextChapter}
              onPress={() => switchChapter(nextChapter)}
            >
              {nextChapter ? `Thiên ${nextChapter.chapter}` : 'Cuối sách'}
            </Button>
          </View>
        </View>
      )}
      <Button
        secondary
        icon={isFav ? 'bookmark' : 'bookmark-outline'}
        disabled={busy}
        onPress={() => {
          void bookmark();
        }}
      >
        {isFav ? 'Đã đánh dấu thiên này' : 'Đánh dấu để đọc lại'}
      </Button>
      <ZhuangziChapterContent chapter={chapter} fulltext={fulltext} onSelectChapter={applyChapter} />
      <Field
        label="Ghi chú chiêm nghiệm của bạn"
        value={note}
        onChangeText={v => {
          setNote(v);
          setMessage('');
        }}
        multiline
        placeholder="Ngụ ngôn này gợi cho mình góc nhìn nào mới?"
        maxLength={10000}
      />
      <Button
        icon="checkmark"
        onPress={() => {
          void save();
        }}
        disabled={busy}
      >
        Lưu ghi chú
      </Button>
      {!!message && (
        <Text accessibilityRole="alert" style={s.bodyStrong}>
          {message}
        </Text>
      )}
      <Button
        secondary
        onPress={() => {
          void Linking.openURL(chapter.source || ZHUANGZI_SOURCE).catch(() =>
            setMessage('Không mở được trang nguồn.')
          );
        }}
      >
        Đối chiếu nguyên văn chữ Hán (Thiên {chapter.chapter})
      </Button>
      {confirmClose && (
        <Card>
          <Text style={s.bodyStrong}>Ghi chú có thay đổi chưa lưu.</Text>
          <Button
            disabled={busy}
            onPress={() => {
              void save().then(ok => {
                if (ok) {
                  if (pendingChapter) applyChapter(pendingChapter);
                  else onClose();
                }
              });
            }}
          >
            {pendingChapter ? 'Lưu rồi chuyển thiên' : 'Lưu trước khi đóng'}
          </Button>
          <Button
            secondary
            disabled={busy}
            onPress={() => {
              if (pendingChapter) applyChapter(pendingChapter);
              else onClose();
            }}
          >
            {pendingChapter ? 'Bỏ thay đổi và chuyển thiên' : 'Bỏ thay đổi và đóng'}
          </Button>
          <Button
            secondary
            disabled={busy}
            onPress={() => {
              setConfirmClose(false);
              setPendingChapter(null);
            }}
          >
            Tiếp tục viết
          </Button>
        </Card>
      )}
    </Sheet>
  );
}
