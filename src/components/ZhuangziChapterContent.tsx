import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from './Typography';
import { C, Card, Chip, Icon, s } from './UI';
import type { ZhuangziChapter, ZhuangziFullTextChapter } from '../lib/personal';
import type { ActiveSpeechHighlight } from '../lib/speech';
import { ChapterAudioPlayer } from './ChapterAudioPlayer';
import { zhuangziDetailArtwork } from '../data/zhuangzi-artwork';

export function ZhuangziChapterContent({
  chapter,
  fulltext,
  onSelectChapter,
}: {
  chapter: ZhuangziChapter;
  fulltext?: ZhuangziFullTextChapter;
  onSelectChapter?: (c: ZhuangziChapter) => void;
}) {
  const [highlight, setHighlight] = useState<ActiveSpeechHighlight>(null);
  const [showFullText, setShowFullText] = useState(false);

  const art = zhuangziDetailArtwork(chapter.chapter);
  const phoneticLines = chapter.phonetic.split('\n').filter(Boolean);
  const translationLines = chapter.translation.split('\n').filter(Boolean);
  const isReadingPoem = highlight?.kind === 'poem';
  const isReadingTranslation = highlight?.kind === 'translation';
  const isReadingAllusion = highlight?.kind === 'allusion';
  const isReadingFullText = highlight?.kind === 'fulltext';
  const fullTextExpanded = showFullText || isReadingFullText;

  return (
    <>
      <Card style={{ backgroundColor: '#F7F0E1', borderColor: isReadingPoem ? C.green : '#E5DCC8' }}>
        <View style={s.row}>
          <Text style={[s.eyebrow, { color: C.gold }]}>THƠ MINH HỌA · 8 CÂU LỤC BÁT</Text>
          {isReadingPoem && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊 Đang đọc</Text>}
        </View>
        <Text selectable testID="zhuangzi-poem" style={{ fontSize: 17, color: C.ink, lineHeight: 30, fontWeight: '500' }}>
          {chapter.poem}
        </Text>
      </Card>

      <Card style={{ backgroundColor: '#FAF5E8', borderColor: '#E8DFC9' }}>
        <Text style={s.eyebrow}>TRÍCH YẾU HÁN VIỆT (BẢN QUÁCH TƯỢNG)</Text>
        <View testID="zhuangzi-phonetic" style={{ gap: 7 }}>
          {phoneticLines.map((line, idx) => (
            <Text key={idx} selectable style={{ fontSize: 17, color: C.ink, lineHeight: 27 }}>
              {line}
            </Text>
          ))}
        </View>
      </Card>

      <ChapterAudioPlayer
        book="zhuangzi"
        zhuangziChapter={chapter}
        zhuangziFullText={fulltext}
        onHighlightChange={setHighlight}
        onSelectZhuangziChapter={onSelectChapter}
      />

      <Card style={{ backgroundColor: '#F7F0E1', borderColor: isReadingTranslation ? C.green : C.line }}>
        <View style={s.row}>
          <Text style={s.eyebrow}>DỊCH NGHĨA & GIẢNG GIẢI</Text>
          {isReadingTranslation && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊 Đang đọc</Text>}
        </View>
        <View testID="zhuangzi-translation" style={{ gap: 9 }}>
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
                <Text selectable style={{ fontSize: 16.5, color: C.ink, lineHeight: 27, fontWeight: activeLine ? '600' : '400' }}>
                  {line}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {chapter.allusions.map((al, aIdx) => {
        const activeAllusion = isReadingAllusion && highlight?.allusionIndex === aIdx;
        return (
          <Card
            key={al.id}
            style={{ backgroundColor: '#FAF5E8', borderColor: activeAllusion ? C.green : '#E5DCC8' }}
          >
            <View style={s.row}>
              <Text style={[s.eyebrow, { color: C.gold }]}>ĐIỂN TÍCH MINH HỌA</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {activeAllusion && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊 Đang đọc</Text>}
                <Chip>{`Điển tích ${aIdx + 1}/${chapter.allusions.length}`}</Chip>
              </View>
            </View>
            <View style={{ gap: 9 }}>
              <Text
                selectable
                style={[
                  { fontSize: 17, lineHeight: 25, color: C.ink, fontWeight: '700' },
                  activeAllusion && highlight?.paragraphIndex === 0 && { color: C.green },
                ]}
              >
                {al.title}{' '}
                <Text style={{ fontSize: 13.5, fontWeight: '500', color: C.muted }}>({al.source})</Text>
              </Text>
              <View
                style={
                  activeAllusion && highlight?.paragraphIndex === 1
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
                  {al.story}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: activeAllusion && highlight?.paragraphIndex === 2 ? '#EAEFE2' : '#F3ECE0',
                  borderRadius: 12,
                  padding: 11,
                  borderLeftWidth: 3,
                  borderLeftColor: activeAllusion && highlight?.paragraphIndex === 2 ? C.green : C.coral,
                }}
              >
                <Text selectable style={{ fontSize: 15, lineHeight: 24, color: C.ink }}>
                  <Text style={{ color: C.coral, fontWeight: '700' }}>Liên hệ: </Text>
                  {al.connection}
                </Text>
              </View>
            </View>
          </Card>
        );
      })}

      {fulltext && (
        <Card style={{ backgroundColor: '#F3EFE4', borderColor: isReadingFullText ? C.green : '#DDD4BF' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mở hoặc thu gọn nguyên văn dịch mới"
            onPress={() => setShowFullText(v => !v)}
            style={s.row}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.eyebrow}>NGUYÊN VĂN DỊCH MỚI TRỌN THIÊN</Text>
              <Text style={s.sectionTitle}>
                Đọc đủ {fulltext.sections.length} đoạn nguyên văn
              </Text>
            </View>
            <Icon name={fullTextExpanded ? 'chevron-up' : 'chevron-down'} size={20} color={C.green} />
          </Pressable>
          {!!fulltext.intro && (
            <Text selectable style={[s.small, { color: C.ink, lineHeight: 22 }]}>
              {fulltext.intro}
            </Text>
          )}
          {fullTextExpanded && (
            <View style={{ gap: 14, marginTop: 4 }} testID="zhuangzi-fulltext">
              {fulltext.sections.map((sec, sIdx) => {
                const activeSec = isReadingFullText && highlight?.sectionIndex === sIdx;
                const paragraphs = sec.text.split('\n').filter(Boolean);
                return (
                  <View
                    key={sec.id}
                    style={{
                      backgroundColor: activeSec ? '#EAEFE2' : '#FAF7EF',
                      borderRadius: 14,
                      padding: 13,
                      borderWidth: 1,
                      borderColor: activeSec ? C.green : '#E5DDD0',
                      gap: 8,
                    }}
                  >
                    <View style={s.row}>
                      <Text style={{ fontSize: 15.5, fontWeight: '700', color: activeSec ? C.green : C.ink, flex: 1 }}>
                        {sIdx + 1}. {sec.heading}
                      </Text>
                      {activeSec && <Text style={{ fontSize: 11, fontWeight: '700', color: C.green }}>🔊</Text>}
                    </View>
                    {!!sec.hanVietSnippet && (
                      <Text selectable style={{ fontSize: 13.5, fontStyle: 'italic', color: C.gold }}>
                        “{sec.hanVietSnippet}”
                      </Text>
                    )}
                    {paragraphs.map((p, pIdx) => (
                      <Text key={pIdx} selectable style={{ fontSize: 15.5, lineHeight: 26, color: C.ink }}>
                        {p}
                      </Text>
                    ))}
                  </View>
                );
              })}
            </View>
          )}
        </Card>
      )}

      <View style={{ gap: 10 }}>
        <Text style={s.eyebrow}>HIỂU THIÊN QUA TRANH</Text>
        <Image
          source={art}
          contentFit="cover"
          accessibilityLabel={`Tranh diễn giải thiên ${chapter.chapter}: ${chapter.title}`}
          style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 20, backgroundColor: '#F5EDDB' }}
        />
        <Text selectable style={[s.small, { lineHeight: 21, color: C.ink }]}>
          {chapter.illustrationCaption}
        </Text>
      </View>

      {chapter.notes.length > 0 && (
        <Card style={{ backgroundColor: '#EAF0E4' }}>
          <Text style={s.sectionTitle}>Chú giải Khái niệm</Text>
          <View style={{ gap: 9 }}>
            {chapter.notes.map((note, idx) => (
              <View key={idx} style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-start' }}>
                <Text style={{ color: C.green, fontSize: 15, lineHeight: 25, fontWeight: '700' }}>•</Text>
                <Text selectable style={[s.body, { flex: 1, fontSize: 15, lineHeight: 25, color: C.ink }]}>
                  {note}
                </Text>
              </View>
            ))}
          </View>
          <Text style={s.small}>
            Biên soạn mới theo mạch bản chữ Hán Quách Tượng (thuộc phạm vi công cộng toàn cầu).
          </Text>
        </Card>
      )}
    </>
  );
}
