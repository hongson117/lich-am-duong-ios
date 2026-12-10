import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AnySpeechMode,
  PlayOrderMode,
  SPEED_OPTIONS,
  useAudioPlayer,
} from '../contexts/AudioPlayerContext';
import { VOICE_PROFILES, VoiceId } from '../native/onnxTts';
import {
  Chapter,
  ZhuangziChapter,
  ZhuangziFullTextChapter,
  chapters,
  zhuangziChapters,
} from '../lib/personal';
import { ActiveSpeechHighlight } from '../lib/speech';
import { Text } from './Typography';
import { C, s } from './UI';

export type ChapterAudioPlayerProps = {
  book?: 'tao' | 'zhuangzi';
  chapter?: Chapter;
  zhuangziChapter?: ZhuangziChapter;
  zhuangziFullText?: ZhuangziFullTextChapter;
  onHighlightChange?: (highlight: ActiveSpeechHighlight) => void;
  onSelectChapter?: (chapter: Chapter) => void;
  onSelectZhuangziChapter?: (chapter: ZhuangziChapter) => void;
};

export function ChapterAudioPlayer({
  book = 'tao',
  chapter,
  zhuangziChapter,
  onHighlightChange,
}: ChapterAudioPlayerProps) {
  const player = useAudioPlayer();
  const isZhuangzi = book === 'zhuangzi' && Boolean(zhuangziChapter);
  const currentChapNum = isZhuangzi
    ? zhuangziChapter!.chapter
    : chapter?.chapter ?? 1;
  const totalChapters = isZhuangzi ? zhuangziChapters.length : chapters.length;

  const isThisChapterPlaying =
    player.status !== 'idle' &&
    player.book === (isZhuangzi ? 'zhuangzi' : 'tao') &&
    player.chapterNum === currentChapNum;

  useEffect(() => {
    if (!onHighlightChange) return;
    onHighlightChange(isThisChapterPlaying ? player.highlight : null);
  }, [isThisChapterPlaying, player.highlight, onHighlightChange]);

  const startMode = (mode: AnySpeechMode) => {
    if (isThisChapterPlaying && player.activeMode === mode) {
      player.togglePause();
      return;
    }
    player.startPlayback(isZhuangzi ? 'zhuangzi' : 'tao', currentChapNum, mode, 0);
  };

  const currentSeg =
    player.status !== 'idle' ? player.activeQueue[player.activeIndex] : undefined;

  const modeButtons: { id: AnySpeechMode; icon: string; label: string }[] = isZhuangzi
    ? [
        { id: 'summary', icon: '🔊', label: 'Thơ & Giảng' },
        { id: 'allusion', icon: '📜', label: 'Điển tích' },
        { id: 'fulltext', icon: '📖', label: 'Nguyên văn' },
        { id: 'all', icon: '✨', label: 'Toàn thiên' },
      ]
    : [
        { id: 'translation', icon: '🔊', label: 'Dịch nghĩa' },
        { id: 'allusion', icon: '📜', label: 'Điển tích' },
        { id: 'both', icon: '✨', label: 'Nghe cả hai' },
      ];

  return (
    <View style={ps.card} testID="chapter-audio-player">
      <View style={ps.topRow}>
        <Text style={ps.eyebrow}>✦ GIỌNG ĐỌC</Text>
        <View style={ps.rates}>
          {SPEED_OPTIONS.map(opt => {
            const selected = player.rate === opt.rate;
            return (
              <Pressable
                key={opt.label}
                accessibilityRole="button"
                accessibilityLabel={`Tốc độ ${opt.label}`}
                accessibilityState={{ selected }}
                onPress={() => player.changeRate(opt.rate)}
                style={[ps.rateBtn, selected && ps.rateBtnActive]}
              >
                <Text style={[ps.rateText, selected && { color: '#FAF7EF' }]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={ps.voiceRow}>
        {(['nam-minh', 'thuc-doan'] as VoiceId[]).map(voiceId => {
          const active = player.voice === voiceId;
          const profile = VOICE_PROFILES[voiceId];
          return (
            <Pressable
              key={voiceId}
              testID={`voice-${voiceId}`}
              accessibilityRole="button"
              accessibilityLabel={`Giọng ${profile.label}`}
              accessibilityState={{ selected: active }}
              onPress={() => player.changeVoice(voiceId)}
              style={[ps.voiceBtn, active && ps.voiceBtnActive]}
            >
              <Text numberOfLines={1} style={[ps.voiceText, active && { color: '#FFFFFF' }]}>
                {profile.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={ps.orderRow}>
        {(
          [
            {
              id: 'sequential' as PlayOrderMode,
              label: `🔁 Liên tục (1→${totalChapters})`,
            },
            { id: 'random' as PlayOrderMode, label: '🔀 Ngẫu nhiên' },
            {
              id: 'single' as PlayOrderMode,
              label: isZhuangzi ? '1️⃣ 1 thiên' : '1️⃣ 1 chương',
            },
          ] as const
        ).map(opt => {
          const active = player.playOrder === opt.id;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => player.setPlayOrder(opt.id)}
              style={[ps.orderBtn, active && ps.orderBtnActive]}
            >
              <Text style={[ps.orderText, active && { color: '#FFFFFF' }]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[ps.modesGrid, isZhuangzi && { flexWrap: 'wrap' }]}>
        {modeButtons.map(btn => {
          const selected = isThisChapterPlaying && player.activeMode === btn.id;
          return (
            <Pressable
              key={btn.id}
              testID={`audio-mode-${btn.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Nghe ${btn.label}`}
              accessibilityState={{ selected }}
              onPress={() => startMode(btn.id)}
              style={[
                ps.modeBtn,
                isZhuangzi ? { minWidth: '47%' } : { flex: 1 },
                selected && ps.modeBtnActive,
              ]}
            >
              <Text style={[ps.modeText, selected && { color: '#FFFFFF' }]}>
                {btn.icon} {btn.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!!player.errorMsg && <Text style={s.error}>{player.errorMsg}</Text>}

      {player.status !== 'idle' && currentSeg && (
        <View style={ps.playerBox} testID="audio-player-active">
          <View style={s.row}>
            <Text style={ps.badge}>
              {player.status === 'paused' ? '⏸ Tạm dừng · ' : '🔊 '}
              {player.book === 'zhuangzi'
                ? `Thiên ${player.chapterNum}`
                : `Ch.${player.chapterNum}`}{' '}
              · {currentSeg.label}
            </Text>
            <Text style={ps.counter}>
              {player.activeIndex + 1} / {player.activeQueue.length}
            </Text>
          </View>
          <Text numberOfLines={2} style={ps.sentence}>
            {currentSeg.text}
          </Text>
          <View style={ps.controls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đoạn trước"
              onPress={() => player.stepSegment(-1)}
              style={ps.ctrlBtn}
            >
              <Text numberOfLines={1} style={ps.ctrlText}>
                ‹ Trước
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={player.status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
              onPress={player.togglePause}
              style={[ps.ctrlBtn, ps.ctrlPrimary]}
            >
              <Text numberOfLines={1} style={[ps.ctrlText, { color: '#FFFFFF' }]}>
                {player.status === 'paused' ? '▶ Tiếp tục' : '⏸ Tạm dừng'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đoạn tiếp"
              onPress={() => player.stepSegment(1)}
              style={ps.ctrlBtn}
            >
              <Text numberOfLines={1} style={ps.ctrlText}>
                Tiếp ›
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chuyển bài kế tiếp"
              onPress={player.skipToNextChapter}
              style={ps.ctrlBtn}
            >
              <Text numberOfLines={1} style={ps.ctrlText}>
                Bài tiếp ⏭
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dừng đọc"
              onPress={player.stopSpeech}
              style={[ps.ctrlBtn, ps.ctrlStop]}
            >
              <Text numberOfLines={1} style={[ps.ctrlText, { color: '#AE402F' }]}>
                Dừng
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const ps = StyleSheet.create({
  card: {
    backgroundColor: '#EFF4EB',
    borderWidth: 1,
    borderColor: '#D5E0CE',
    borderRadius: 22,
    padding: 15,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: C.green,
  },
  voiceRow: {
    flexDirection: 'row',
    backgroundColor: '#E2EADC',
    borderRadius: 12,
    padding: 3,
    gap: 4,
  },
  voiceBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceBtnActive: {
    backgroundColor: '#183F36',
  },
  voiceText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#355245',
  },
  rates: {
    flexDirection: 'row',
    backgroundColor: '#E2EADC',
    borderRadius: 12,
    padding: 2,
    gap: 2,
  },
  rateBtn: {
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 10,
  },
  rateBtnActive: {
    backgroundColor: '#183F36',
  },
  rateText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#495A4E',
  },
  orderRow: {
    flexDirection: 'row',
    gap: 6,
  },
  orderBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D2DEC9',
    backgroundColor: '#F6F9F3',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  orderBtnActive: {
    backgroundColor: C.green,
    borderColor: C.green,
  },
  orderText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#355245',
  },
  modesGrid: {
    flexDirection: 'row',
    gap: 7,
  },
  modeBtn: {
    flexGrow: 1,
    borderWidth: 1,
    borderColor: '#C8D6C0',
    backgroundColor: '#FAF7EF',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: C.green,
    borderColor: C.green,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '700',
    color: C.ink,
  },
  playerBox: {
    backgroundColor: '#FAF7EF',
    borderWidth: 1,
    borderColor: '#DDE5D6',
    borderRadius: 15,
    padding: 11,
    gap: 8,
  },
  badge: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: C.gold,
  },
  counter: {
    fontSize: 11,
    fontWeight: '600',
    color: C.muted,
  },
  sentence: {
    fontSize: 13.5,
    lineHeight: 20,
    color: C.ink,
  },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  ctrlBtn: {
    borderWidth: 1,
    borderColor: '#D5DED0',
    backgroundColor: '#EFF4EB',
    borderRadius: 11,
    paddingVertical: 7,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlPrimary: {
    minWidth: 96,
    flexGrow: 1,
    backgroundColor: '#183F36',
    borderColor: '#183F36',
  },
  ctrlStop: {
    backgroundColor: '#FAEBDC',
    borderColor: '#EED3B9',
  },
  ctrlText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: C.ink,
  },
});
