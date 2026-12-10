import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { VOICE_PROFILES, VoiceId } from '../native/onnxTts';
import { chapterDetailArtwork } from '../data/tao-detail-artwork';
import { zhuangziArtwork } from '../data/zhuangzi-artwork';
import { chapters, getZhuangziFullText, zhuangziChapters } from '../lib/personal';
import { Text } from './Typography';
import { Button, C, Card, Chip, Sheet, s } from './UI';

type ReaderTheme = 'paper' | 'light' | 'night';
type FontScale = 'small' | 'medium' | 'large';

const THEMES: Record<
  ReaderTheme,
  { label: string; bg: string; cardBg: string; border: string; ink: string; muted: string; accent: string }
> = {
  paper: {
    label: 'Giấy cổ',
    bg: '#F7F2E6',
    cardBg: '#FDF9F0',
    border: '#E5DCC6',
    ink: '#221E18',
    muted: '#6E6353',
    accent: '#2E6B50',
  },
  light: {
    label: 'Sáng',
    bg: '#FFFFFF',
    cardBg: '#F6F7F5',
    border: '#E1E4DF',
    ink: '#18241E',
    muted: '#5E6862',
    accent: '#2E6B50',
  },
  night: {
    label: 'Ban đêm',
    bg: '#161A17',
    cardBg: '#202621',
    border: '#303932',
    ink: '#E7E4DA',
    muted: '#A4ABA1',
    accent: '#7EC49E',
  },
};

const FONT_SIZES: Record<FontScale, { label: string; size: number; line: number }> = {
  small: { label: 'Nhỏ', size: 15.5, line: 26 },
  medium: { label: 'Vừa', size: 18, line: 30 },
  large: { label: 'Lớn', size: 21, line: 35 },
};

export function BookReaderModal({
  book,
  initialChapter,
  onProgress,
  onClose,
}: {
  book: 'tao' | 'zhuangzi';
  initialChapter: number;
  onProgress: (book: 'tao' | 'zhuangzi', chapterNum: number) => void;
  onClose: () => void;
}) {
  const total = book === 'tao' ? chapters.length : zhuangziChapters.length;
  const clampedInit = Math.min(Math.max(1, initialChapter), total);
  const [chapNum, setChapNum] = useState(clampedInit);
  const [showToc, setShowToc] = useState(false);
  const [theme, setTheme] = useState<ReaderTheme>('paper');
  const [fontScale, setFontScale] = useState<FontScale>('medium');

  const player = useAudioPlayer();
  const palette = THEMES[theme];
  const typo = FONT_SIZES[fontScale];

  const isPlayingThis =
    player.status !== 'idle' && player.book === book && player.chapterNum === chapNum;

  const goChapter = (next: number) => {
    const valid = Math.min(Math.max(1, next), total);
    setChapNum(valid);
    setShowToc(false);
    onProgress(book, valid);
  };

  const toggleListen = () => {
    if (isPlayingThis) {
      player.togglePause();
      return;
    }
    player.startPlayback(book, chapNum, book === 'tao' ? 'both' : 'all', 0);
  };

  const taoChap = book === 'tao' ? chapters[chapNum - 1] ?? chapters[0] : null;
  const zzChap = book === 'zhuangzi' ? zhuangziChapters[chapNum - 1] ?? zhuangziChapters[0] : null;
  const zzFull = zzChap ? getZhuangziFullText(zzChap.chapter) : undefined;

  const headerTitle =
    book === 'tao'
      ? `Sách Đạo Đức Kinh · Chương ${chapNum}/${total}`
      : `Sách Nam Hoa Kinh · Thiên ${chapNum}/${total}`;

  return (
    <Sheet visible title={headerTitle} onClose={onClose} dismissOnBackdrop={false}>
      <Card style={{ backgroundColor: palette.cardBg, borderColor: palette.border, padding: 13, gap: 10 }}>
        <View style={s.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setShowToc(v => !v)}
            style={[bs.ctrlPill, { borderColor: palette.border, backgroundColor: showToc ? palette.accent : palette.bg }]}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: showToc ? '#fff' : palette.ink }}>
              ☰ Mục lục ({total})
            </Text>
          </Pressable>
          <Pressable
            testID="book-reader-listen"
            accessibilityRole="button"
            onPress={toggleListen}
            style={[bs.ctrlPill, { borderColor: palette.accent, backgroundColor: isPlayingThis ? palette.accent : palette.bg }]}
          >
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: isPlayingThis ? '#fff' : palette.accent }}>
              {isPlayingThis
                ? player.status === 'paused'
                  ? '▶ Tiếp tục nghe'
                  : '⏸ Đang đọc'
                : `🔊 Nghe ${VOICE_PROFILES[player.voice].label}`}
            </Text>
          </Pressable>
        </View>

        <View style={s.row}>
          <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.muted }}>
            Giọng đọc
          </Text>
          <View style={bs.group}>
            {(['nam-minh', 'thuc-doan'] as VoiceId[]).map(voiceId => {
              const active = player.voice === voiceId;
              const profile = VOICE_PROFILES[voiceId];
              return (
                <Pressable
                  key={voiceId}
                  testID={`reader-voice-${voiceId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Giọng ${profile.label}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => player.changeVoice(voiceId)}
                  style={[bs.miniPill, active && { backgroundColor: palette.accent }]}
                >
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#fff' : palette.muted }}
                  >
                    {profile.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={s.row}>
          <View style={bs.group}>
            {(Object.keys(FONT_SIZES) as FontScale[]).map(k => {
              const active = fontScale === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  onPress={() => setFontScale(k)}
                  style={[bs.miniPill, active && { backgroundColor: palette.accent }]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#fff' : palette.muted }}>
                    {FONT_SIZES[k].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={bs.group}>
            {(Object.keys(THEMES) as ReaderTheme[]).map(k => {
              const active = theme === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="button"
                  onPress={() => setTheme(k)}
                  style={[bs.miniPill, active && { backgroundColor: palette.accent }]}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: active ? '#fff' : palette.muted }}>
                    {THEMES[k].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {showToc && (
          <ScrollView style={{ maxHeight: 240, borderTopWidth: 1, borderColor: palette.border, paddingTop: 8 }}>
            <View style={{ gap: 6 }}>
              {(book === 'tao' ? chapters : zhuangziChapters).map(item => {
                const active = item.chapter === chapNum;
                return (
                  <Pressable
                    key={item.chapter}
                    onPress={() => goChapter(item.chapter)}
                    style={{
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 10,
                      backgroundColor: active ? palette.accent : 'transparent',
                    }}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: active ? '700' : '500', color: active ? '#fff' : palette.ink }}>
                      {book === 'tao' ? 'Chương' : 'Thiên'} {item.chapter}. {item.title}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
      </Card>

      <View style={{ backgroundColor: palette.bg, borderRadius: 20, borderWidth: 1, borderColor: palette.border, padding: 18, gap: 16 }}>
        {taoChap && (
          <>
            <View style={{ gap: 4 }}>
              <Text style={[s.eyebrow, { color: C.gold }]}>CHƯƠNG {taoChap.chapter} · {taoChap.topic.toUpperCase()}</Text>
              <Text style={[s.title, { fontSize: 24, color: palette.ink }]}>{taoChap.title}</Text>
            </View>
            <Image
              source={chapterDetailArtwork(taoChap.chapter).image}
              contentFit="cover"
              style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 14 }}
            />
            <View style={{ borderLeftWidth: 3, borderColor: palette.accent, paddingLeft: 12 }}>
              <Text selectable style={{ fontSize: typo.size, lineHeight: typo.line, fontStyle: 'italic', color: palette.ink }}>
                {taoChap.poem}
              </Text>
            </View>
            <View style={{ backgroundColor: palette.cardBg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: palette.border }}>
              <Text style={[s.eyebrow, { color: palette.muted, marginBottom: 4 }]}>PHIÊN ÂM HÁN VIỆT (VƯƠNG BẬT)</Text>
              <Text selectable style={{ fontSize: typo.size - 1, lineHeight: typo.line - 2, color: palette.muted }}>
                {taoChap.phonetic}
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={[s.eyebrow, { color: palette.accent }]}>DỊCH NGHĨA</Text>
              <Text selectable style={{ fontSize: typo.size, lineHeight: typo.line, color: palette.ink }}>
                {taoChap.translation}
              </Text>
            </View>
            {taoChap.allusion && (
              <View style={{ backgroundColor: palette.cardBg, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: palette.border, gap: 8 }}>
                <Text style={[s.eyebrow, { color: C.gold }]}>ĐIỂN TÍCH: {taoChap.allusion.title.toUpperCase()}</Text>
                <Text selectable style={{ fontSize: typo.size - 0.5, lineHeight: typo.line - 1, color: palette.ink }}>
                  {taoChap.allusion.story}
                </Text>
                <Text selectable style={{ fontSize: typo.size - 1.5, lineHeight: typo.line - 3, color: palette.muted }}>
                  Liên hệ: {taoChap.allusion.connection}
                </Text>
              </View>
            )}
            {taoChap.notes?.length > 0 && (
              <View style={{ gap: 6 }}>
                <Text style={[s.eyebrow, { color: palette.muted }]}>CHÚ GIẢI & KHẢO CỨU</Text>
                {taoChap.notes.map((n, idx) => (
                  <Text key={idx} selectable style={{ fontSize: typo.size - 1.5, lineHeight: typo.line - 3, color: palette.muted }}>
                    • {n}
                  </Text>
                ))}
              </View>
            )}
          </>
        )}

        {zzChap && (
          <>
            <View style={{ gap: 4 }}>
              <Text style={[s.eyebrow, { color: C.gold }]}>
                {zzChap.sectionLabel.toUpperCase()} {zzChap.chapter} · {zzChap.topic.toUpperCase()}
              </Text>
              <Text style={[s.title, { fontSize: 24, color: palette.ink }]}>{zzChap.title}</Text>
              <Text style={{ fontSize: 14, fontStyle: 'italic', color: palette.muted }}>{zzChap.subtitle}</Text>
            </View>
            <Image
              source={zhuangziArtwork(zzChap.chapter).detail}
              contentFit="cover"
              style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }}
            />
            <View style={{ borderLeftWidth: 3, borderColor: palette.accent, paddingLeft: 12 }}>
              <Text selectable style={{ fontSize: typo.size, lineHeight: typo.line, fontStyle: 'italic', color: palette.ink }}>
                {zzChap.poem}
              </Text>
            </View>
            <View style={{ backgroundColor: palette.cardBg, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: palette.border }}>
              <Text style={[s.eyebrow, { color: palette.muted, marginBottom: 4 }]}>TRÍCH YẾU HÁN VIỆT</Text>
              <Text selectable style={{ fontSize: typo.size - 1, lineHeight: typo.line - 2, color: palette.muted }}>
                {zzChap.phonetic}
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={[s.eyebrow, { color: palette.accent }]}>GIẢNG GIẢI TOÀN THIÊN</Text>
              <Text selectable style={{ fontSize: typo.size, lineHeight: typo.line, color: palette.ink }}>
                {zzChap.translation}
              </Text>
            </View>
            {zzChap.allusions.map((al, i) => (
              <View
                key={al.id || i}
                style={{ backgroundColor: palette.cardBg, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: palette.border, gap: 6 }}
              >
                <Text style={[s.eyebrow, { color: C.gold }]}>{al.title}</Text>
                <Text selectable style={{ fontSize: typo.size - 0.5, lineHeight: typo.line - 1, color: palette.ink }}>
                  {al.story}
                </Text>
                <Text selectable style={{ fontSize: typo.size - 1.5, lineHeight: typo.line - 3, color: palette.muted }}>
                  Ý nghĩa: {al.connection}
                </Text>
              </View>
            ))}
            {zzFull && (
              <View style={{ gap: 14, borderTopWidth: 1, borderColor: palette.border, paddingTop: 12 }}>
                <Text style={[s.eyebrow, { color: palette.accent }]}>
                  NGUYÊN VĂN DỊCH TRỌN THIÊN ({zzFull.sections.length} TIẾT)
                </Text>
                {!!zzFull.intro && (
                  <Text style={{ fontSize: typo.size - 1, fontStyle: 'italic', color: palette.muted }}>
                    {zzFull.intro}
                  </Text>
                )}
                {zzFull.sections.map((sec, idx) => (
                  <View key={sec.id || idx} style={{ gap: 6 }}>
                    <Text style={{ fontSize: typo.size + 0.5, fontWeight: '700', color: palette.accent }}>
                      Tiết {idx + 1}. {sec.heading}
                    </Text>
                    {!!sec.hanVietSnippet && (
                      <Text style={{ fontSize: typo.size - 2, fontStyle: 'italic', color: palette.muted }}>
                        {sec.hanVietSnippet}
                      </Text>
                    )}
                    <Text selectable style={{ fontSize: typo.size, lineHeight: typo.line, color: palette.ink }}>
                      {sec.text}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </View>

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Button secondary icon="chevron-back" disabled={chapNum <= 1} onPress={() => goChapter(chapNum - 1)}>
            {chapNum > 1 ? `Trang trước (${chapNum - 1})` : 'Đầu sách'}
          </Button>
        </View>
        <Chip>{chapNum}/{total}</Chip>
        <View style={{ flex: 1 }}>
          <Button secondary icon="chevron-forward" disabled={chapNum >= total} onPress={() => goChapter(chapNum + 1)}>
            {chapNum < total ? `Trang sau (${chapNum + 1})` : 'Hết sách'}
          </Button>
        </View>
      </View>
    </Sheet>
  );
}

const bs = StyleSheet.create({
  ctrlPill: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  group: {
    flexDirection: 'row',
    gap: 4,
  },
  miniPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'rgba(128,128,128,0.1)',
  },
});
