import React, { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from './Typography';
import { C, Card, s } from './UI';
import type { Chapter } from '../lib/personal';
import type { ActiveSpeechHighlight } from '../lib/speech';
import { ChapterAudioPlayer } from './ChapterAudioPlayer';
import { chapterDetailArtwork } from '../data/tao-detail-artwork';

export function ChapterContent({
  chapter,
  onSelectChapter,
}: {
  chapter: Chapter;
  onSelectChapter?: (c: Chapter) => void;
}) {
  const [highlight, setHighlight] = useState<ActiveSpeechHighlight>(null);
  const art = chapterDetailArtwork(chapter.chapter).image;
  const phoneticLines = chapter.phonetic.split('\n').filter(Boolean);
  const translationLines = chapter.translation.split('\n').filter(Boolean);
  const isReadingTranslation = highlight?.kind === 'translation';
  const isReadingAllusion = highlight?.kind === 'allusion';

  return <>
    <Card style={{ backgroundColor: '#F7F0E1', borderColor: '#E5DCC8' }}>
      <Text style={[s.eyebrow, { color: C.gold }]}>THƠ MINH HỌA</Text>
      <Text selectable testID="chapter-poem" style={{ fontSize: 18, color: C.ink, lineHeight: 31, fontWeight: '500' }}>{chapter.poem}</Text>
    </Card>
    <Card style={{ backgroundColor: '#FAF5E8', borderColor: '#E8DFC9' }}>
      <Text style={s.eyebrow}>PHIÊN ÂM HÁN VIỆT (BẢN VƯƠNG BẬT)</Text>
      <View testID="chapter-phonetic" style={{ gap: 7 }}>
        {phoneticLines.map((line, idx) => (
          <Text key={idx} selectable style={{ fontSize: 18, color: C.ink, lineHeight: 28 }}>{line}</Text>
        ))}
      </View>
    </Card>
    <ChapterAudioPlayer chapter={chapter} onHighlightChange={setHighlight} onSelectChapter={onSelectChapter} />
    <Card style={{ backgroundColor: '#F7F0E1', borderColor: isReadingTranslation ? C.green : C.line }}>
      <View style={s.row}>
        <Text style={s.eyebrow}>DỊCH NGHĨA</Text>
        {isReadingTranslation && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊 Đang đọc</Text>}
      </View>
      <View testID="chapter-translation" style={{ gap: 8 }}>
        {translationLines.map((line, idx) => {
          const activeLine = isReadingTranslation && highlight?.paragraphIndex === idx;
          return (
            <View
              key={idx}
              style={
                activeLine
                  ? {
                      backgroundColor: '#EAEFE2',
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderLeftWidth: 3,
                      borderLeftColor: C.green,
                    }
                  : undefined
              }
            >
              <Text selectable style={{ fontSize: 17, color: C.ink, lineHeight: 27, fontWeight: activeLine ? '600' : '400' }}>
                {line}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={s.small}>Bản Vương Bật · Dịch nghĩa biên soạn mới, tham khảo Ngô Tất Tố – Nguyễn Đức Tịnh (1942).</Text>
    </Card>
    {chapter.allusion && <Card style={{ backgroundColor: '#FAF5E8', borderColor: isReadingAllusion ? C.green : '#E5DCC8' }}>
      <View style={s.row}>
        <Text style={[s.eyebrow, { color: C.gold }]}>ĐIỂN TÍCH MINH HỌA</Text>
        {isReadingAllusion && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊 Đang đọc</Text>}
      </View>
      <View testID="chapter-allusion" style={{ gap: 9 }}>
        <Text
          selectable
          style={[
            { fontSize: 17, lineHeight: 25, color: C.ink, fontWeight: '700' },
            isReadingAllusion && highlight?.paragraphIndex === 0 && { color: C.green },
          ]}
        >
          {chapter.allusion.title}{' '}
          <Text style={{ fontSize: 14, fontWeight: '500', color: C.muted }}>({chapter.allusion.source})</Text>
        </Text>
        <View
          style={
            isReadingAllusion && highlight?.paragraphIndex === 1
              ? {
                  backgroundColor: '#EAEFE2',
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderLeftWidth: 3,
                  borderLeftColor: C.green,
                }
              : undefined
          }
        >
          <Text selectable style={{ fontSize: 16, lineHeight: 26, color: C.ink }}>
            {chapter.allusion.story}
          </Text>
        </View>
        <View
          style={{
            backgroundColor: isReadingAllusion && highlight?.paragraphIndex === 2 ? '#EAEFE2' : '#F3ECE0',
            borderRadius: 12,
            padding: 11,
            borderLeftWidth: 3,
            borderLeftColor: isReadingAllusion && highlight?.paragraphIndex === 2 ? C.green : C.coral,
          }}
        >
          <Text selectable style={{ fontSize: 15, lineHeight: 24, color: C.ink }}>
            <Text style={{ color: C.coral, fontWeight: '700' }}>Liên hệ: </Text>
            {chapter.allusion.connection}
          </Text>
        </View>
      </View>
    </Card>}
    <View style={{ gap: 10 }}>
      <Text style={s.eyebrow}>HIỂU CHƯƠNG QUA TRANH</Text>
      <Image source={art} contentFit="cover" accessibilityLabel={`Tranh diễn giải chương ${chapter.chapter}: ${chapter.title}`} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 20, backgroundColor: '#F5EDDB' }} />
      <Text selectable style={[s.small, { lineHeight: 21, color: C.ink }]}>{chapter.illustration}</Text>
    </View>
    {chapter.notes && chapter.notes.length > 0 && <Card style={{ backgroundColor: '#EAF0E4' }}>
      <Text style={s.sectionTitle}>Chú giải & Khảo cứu</Text>
      <View style={{ gap: 9 }}>
        {chapter.notes.map((note, idx) => <View key={idx} style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-start' }}><Text style={{ color: C.green, fontSize: 15, lineHeight: 25, fontWeight: '700' }}>•</Text><Text selectable style={[s.body, { flex: 1, fontSize: 15, lineHeight: 25, color: C.ink }]}>{note}</Text></View>)}
      </View>
      <Text style={s.small}>Tóm lược từ vựng và ý kiến khảo cứu trong “Lão Tử – Triết học khảo cứu” của Ngô Tất Tố – Nguyễn Đức Tịnh (Mai Lĩnh, Hà Nội, 1942, thuộc phạm vi công cộng).</Text>
    </Card>}
  </>;
}
