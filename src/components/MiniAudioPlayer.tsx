import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PlayerBook, useAudioPlayer } from '../contexts/AudioPlayerContext';
import { chapters, zhuangziChapters } from '../lib/personal';
import { VOICE_PROFILES } from '../native/onnxTts';
import { Text } from './Typography';
import { C, Icon } from './UI';

export function MiniAudioPlayer({
  onOpenCurrent,
}: {
  onOpenCurrent: (book: PlayerBook, chapterNum: number) => void;
}) {
  const player = useAudioPlayer();
  if (player.status === 'idle' || player.activeQueue.length === 0) return null;

  const seg = player.activeQueue[player.activeIndex];
  if (!seg) return null;

  const title =
    player.book === 'zhuangzi'
      ? `Nam Hoa Kinh · Thiên ${player.chapterNum}: ${zhuangziChapters[player.chapterNum - 1]?.title ?? ''}`
      : `Đạo Đức Kinh · Ch.${player.chapterNum}: ${chapters[player.chapterNum - 1]?.title ?? ''}`;

  return (
    <View style={ms.bar} testID="mini-audio-player">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Mở lại bài đang nghe"
        onPress={() => onOpenCurrent(player.book, player.chapterNum)}
        style={ms.info}
      >
        <View style={ms.dot}>
          <Icon
            name={player.status === 'paused' ? 'pause' : 'volume-high'}
            size={16}
            color="#fff"
          />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text numberOfLines={1} style={ms.title}>
            {title}
          </Text>
          <Text numberOfLines={1} style={ms.sub}>
            {VOICE_PROFILES[player.voice].label} · {seg.label} ({player.activeIndex + 1}/{player.activeQueue.length}) · {seg.text}
          </Text>
        </View>
      </Pressable>
      <View style={ms.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={player.status === 'paused' ? 'Tiếp tục đọc' : 'Tạm dừng đọc'}
          onPress={player.togglePause}
          style={ms.btn}
        >
          <Icon name={player.status === 'paused' ? 'play' : 'pause'} size={17} color="#fff" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Bài kế tiếp"
          onPress={player.skipToNextChapter}
          style={ms.btnSec}
        >
          <Icon name="play-skip-forward" size={16} color={C.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dừng đọc"
          onPress={player.stopSpeech}
          style={ms.btnStop}
        >
          <Icon name="close" size={17} color="#AE402F" />
        </Pressable>
      </View>
    </View>
  );
}

const ms = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#EAF0E3',
    borderTopWidth: 1,
    borderColor: '#D4DFC9',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  info: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.ink,
  },
  sub: {
    fontSize: 11,
    color: C.muted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSec: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#DCE6D3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnStop: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAEBDC',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
