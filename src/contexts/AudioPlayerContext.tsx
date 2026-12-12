import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  chapters,
  getZhuangziFullText,
  zhuangziChapters,
} from '../lib/personal';
import {
  ActiveSpeechHighlight,
  SpeechMode,
  SpeechSegment,
  ZhuangziSpeechMode,
  buildSpeechQueue,
  buildZhuangziSpeechQueue,
} from '../lib/speech';
import {
  VOICE_PROFILES,
  VoiceId,
  isOnnxTtsAvailable,
  pauseOnnxTts,
  resumeOnnxTts,
  setOnnxPlaybackNotification,
  speakTextOnnx,
  stopOnnxForegroundService,
  stopOnnxTts,
  subscribeOnnxTtsActions,
  warmupOnnxTts,
} from '../native/onnxTts';

export type PlayOrderMode = 'sequential' | 'random' | 'single';
export type AnySpeechMode = SpeechMode | ZhuangziSpeechMode;
export type PlayerBook = 'tao' | 'zhuangzi';

export const SPEED_OPTIONS: { label: string; rate: number; onnxSpeed: number }[] = [
  { label: '0.9x', rate: 0.9, onnxSpeed: 0.9 },
  { label: '1.0x', rate: 1.0, onnxSpeed: 1.0 },
  { label: '1.15x', rate: 1.15, onnxSpeed: 1.15 },
];

type AudioPlayerContextValue = {
  book: PlayerBook;
  chapterNum: number;
  status: 'idle' | 'playing' | 'paused';
  activeMode: AnySpeechMode | null;
  activeIndex: number;
  activeQueue: SpeechSegment[];
  rate: number;
  voice: VoiceId;
  playOrder: PlayOrderMode;
  highlight: ActiveSpeechHighlight;
  errorMsg: string;
  onnxReady: boolean;
  startPlayback: (
    book: PlayerBook,
    chapNum: number,
    mode: AnySpeechMode,
    startIdx?: number
  ) => void;
  togglePause: () => void;
  stopSpeech: () => void;
  stepSegment: (delta: number) => void;
  skipToNextChapter: () => void;
  changeRate: (nextRate: number) => void;
  changeVoice: (nextVoice: VoiceId) => void;
  setPlayOrder: (nextOrder: PlayOrderMode) => void;
};

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

function formatNotificationMeta(
  targetBook: PlayerBook,
  chapNum: number,
  voice: VoiceId,
  seg: SpeechSegment | undefined
): { title: string; subtitle: string } {
  const voiceLabel = VOICE_PROFILES[voice]?.label ?? 'Giọng Nam - Vi';
  const subtitle = seg?.label ? `${voiceLabel} · ${seg.label}` : `Giọng ${voiceLabel}`;
  if (targetBook === 'zhuangzi') {
    const ch = zhuangziChapters[chapNum - 1];
    const title = ch ? `Nam Hoa Kinh · Thiên ${ch.chapter}: ${ch.title}` : `Nam Hoa Kinh · Thiên ${chapNum}`;
    return { title, subtitle };
  }
  const ch = chapters[chapNum - 1];
  const title = ch ? `Đạo Đức Kinh · Chương ${ch.chapter}: ${ch.title}` : `Đạo Đức Kinh · Chương ${chapNum}`;
  return { title, subtitle };
}

export function AudioPlayerProvider({
  children,
  initialVoice = 'nam-minh',
  onVoiceChange,
  onBookChapterChange,
}: {
  children: React.ReactNode;
  initialVoice?: VoiceId;
  onVoiceChange?: (voice: VoiceId) => void;
  onBookChapterChange?: (book: PlayerBook, chapterNum: number) => void;
}) {
  const [book, setBook] = useState<PlayerBook>('tao');
  const [chapterNum, setChapterNum] = useState(1);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeMode, setActiveMode] = useState<AnySpeechMode | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeQueue, setActiveQueue] = useState<SpeechSegment[]>([]);
  const [rate, setRate] = useState(
    () => VOICE_PROFILES[initialVoice]?.defaultRate ?? 1.0
  );
  const [voice, setVoice] = useState<VoiceId>(initialVoice);
  const [playOrder, setPlayOrderState] = useState<PlayOrderMode>('sequential');
  const [highlight, setHighlight] = useState<ActiveSpeechHighlight>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const onnxReady = useMemo(() => isOnnxTtsAvailable(), []);
  const sessionRef = useRef(0);
  const statusRef = useRef<'idle' | 'playing' | 'paused'>('idle');
  const bookRef = useRef<PlayerBook>('tao');
  const chapRef = useRef(1);
  const voiceRatesRef = useRef<Record<VoiceId, number>>({
    'nam-minh': VOICE_PROFILES['nam-minh'].defaultRate,
    'thuc-doan': VOICE_PROFILES['thuc-doan'].defaultRate,
  });
  const rateRef = useRef(VOICE_PROFILES[initialVoice]?.defaultRate ?? 1.0);
  const voiceRef = useRef<VoiceId>(initialVoice);
  const manualVoiceRef = useRef(false);
  const playOrderRef = useRef<PlayOrderMode>('sequential');
  const activeModeRef = useRef<AnySpeechMode | null>(null);
  const queueRef = useRef<SpeechSegment[]>([]);
  const visitedRandomRef = useRef<number[]>([1]);
  const onBookChapterChangeRef = useRef(onBookChapterChange);
  const onVoiceChangeRef = useRef(onVoiceChange);
  const playSequenceRef = useRef<
    ((
      targetBook: PlayerBook,
      chapNum: number,
      mode: AnySpeechMode,
      startIdx: number,
      token: number
    ) => Promise<void>) | null
  >(null);

  useEffect(() => {
    onBookChapterChangeRef.current = onBookChapterChange;
    onVoiceChangeRef.current = onVoiceChange;
  }, [onBookChapterChange, onVoiceChange]);

  useEffect(() => {
    if (!manualVoiceRef.current && statusRef.current === 'idle' && initialVoice !== voiceRef.current) {
      const nextRate = voiceRatesRef.current[initialVoice] ?? VOICE_PROFILES[initialVoice].defaultRate;
      voiceRef.current = initialVoice;
      rateRef.current = nextRate;
      setVoice(initialVoice);
      setRate(nextRate);
    }
  }, [initialVoice]);

  useEffect(() => {
    statusRef.current = status;
    bookRef.current = book;
    chapRef.current = chapterNum;
    rateRef.current = rate;
    voiceRef.current = voice;
    playOrderRef.current = playOrder;
    activeModeRef.current = activeMode;
  }, [status, book, chapterNum, rate, voice, playOrder, activeMode]);

  useEffect(() => {
    if (onnxReady) {
      void warmupOnnxTts(voiceRef.current).catch(() => {});
    }
  }, [onnxReady]);

  const buildQueueFor = useCallback(
    (targetBook: PlayerBook, chapNum: number, mode: AnySpeechMode): SpeechSegment[] => {
      if (targetBook === 'zhuangzi') {
        const targetZ = zhuangziChapters[chapNum - 1] ?? zhuangziChapters[0];
        const targetFt = getZhuangziFullText(targetZ.chapter);
        const zMode: ZhuangziSpeechMode =
          mode === 'summary' || mode === 'allusion' || mode === 'fulltext' || mode === 'all'
            ? mode
            : 'summary';
        return buildZhuangziSpeechQueue(targetZ, targetFt, zMode);
      }
      const target = chapters[chapNum - 1] ?? chapters[0];
      const tMode: SpeechMode =
        mode === 'translation' || mode === 'allusion' || mode === 'both' ? mode : 'translation';
      return buildSpeechQueue(target, tMode);
    },
    []
  );

  const pickNextChapterNum = useCallback((targetBook: PlayerBook, current: number): number => {
    const total = targetBook === 'zhuangzi' ? zhuangziChapters.length : chapters.length;
    if (playOrderRef.current === 'random') {
      const visited = new Set(visitedRandomRef.current);
      const remaining: number[] = [];
      for (let i = 1; i <= total; i++) {
        if (!visited.has(i)) remaining.push(i);
      }
      const pool = remaining.length > 0 ? remaining : Array.from({ length: total }, (_, i) => i + 1);
      if (remaining.length === 0) visitedRandomRef.current = [current];
      const filtered = pool.filter(x => x !== current);
      const pickPool = filtered.length > 0 ? filtered : pool;
      const picked = pickPool[Math.floor(Math.random() * pickPool.length)];
      visitedRandomRef.current.push(picked);
      return picked;
    }
    return current >= total ? 1 : current + 1;
  }, []);

  const cancelPlayback = useCallback(() => {
    sessionRef.current += 1;
    if (onnxReady) {
      stopOnnxTts();
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }, [onnxReady]);

  const stopSpeech = useCallback(() => {
    cancelPlayback();
    statusRef.current = 'idle';
    activeModeRef.current = null;
    queueRef.current = [];
    setStatus('idle');
    setActiveMode(null);
    setActiveIndex(0);
    setActiveQueue([]);
    setHighlight(null);
    setErrorMsg('');
    if (onnxReady) stopOnnxForegroundService();
  }, [cancelPlayback, onnxReady]);

  const playSegmentSequence = useCallback(
    async (
      targetBook: PlayerBook,
      chapNum: number,
      mode: AnySpeechMode,
      startIdx: number,
      token: number
    ) => {
      const queue = buildQueueFor(targetBook, chapNum, mode);
      queueRef.current = queue;
      bookRef.current = targetBook;
      chapRef.current = chapNum;
      activeModeRef.current = mode;
      setBook(targetBook);
      setChapterNum(chapNum);
      setActiveMode(mode);
      setActiveQueue(queue);

      if (queue.length === 0 || startIdx < 0 || startIdx >= queue.length) {
        if (sessionRef.current === token) stopSpeech();
        return;
      }

      if (onnxReady) {
        for (let idx = startIdx; idx < queue.length; idx++) {
          if (sessionRef.current !== token) return;
          const seg = queue[idx];
          setActiveIndex(idx);
          setHighlight({
            kind: seg.kind,
            paragraphIndex: seg.paragraphIndex,
            allusionIndex: seg.allusionIndex,
            sectionIndex: seg.sectionIndex,
          });
          const meta = formatNotificationMeta(targetBook, chapNum, voiceRef.current, seg);
          setOnnxPlaybackNotification(meta.title, meta.subtitle, true);

          const speedSpec =
            SPEED_OPTIONS.find(x => x.rate === rateRef.current) ?? SPEED_OPTIONS[1];
          try {
            const res = await speakTextOnnx(
              seg.text,
              voiceRef.current,
              speedSpec.onnxSpeed,
              () => sessionRef.current !== token
            );
            if (res === 'stopped' || sessionRef.current !== token) return;
          } catch (err) {
            if (sessionRef.current === token) {
              setErrorMsg(
                err instanceof Error ? err.message : 'Không phát được giọng đọc.'
              );
              stopSpeech();
            }
            return;
          }
        }
        if (sessionRef.current !== token) return;
        if (playOrderRef.current === 'single') {
          stopSpeech();
          return;
        }
        const nextChap = pickNextChapterNum(targetBook, chapNum);
        onBookChapterChangeRef.current?.(targetBook, nextChap);
        await playSequenceRef.current?.(targetBook, nextChap, mode, 0, token);
        return;
      }

      // Web SpeechSynthesis fallback
      const stepWeb = (idx: number) => {
        if (sessionRef.current !== token) return;
        if (idx >= queue.length) {
          if (playOrderRef.current === 'single') {
            stopSpeech();
            return;
          }
          const nextChap = pickNextChapterNum(targetBook, chapNum);
          onBookChapterChangeRef.current?.(targetBook, nextChap);
          void playSequenceRef.current?.(targetBook, nextChap, mode, 0, token);
          return;
        }
        const seg = queue[idx];
        setActiveIndex(idx);
        setHighlight({
          kind: seg.kind,
          paragraphIndex: seg.paragraphIndex,
          allusionIndex: seg.allusionIndex,
          sectionIndex: seg.sectionIndex,
        });
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          setErrorMsg('Giọng đọc khả dụng trên ứng dụng di động.');
          stopSpeech();
          return;
        }
        const utter = new SpeechSynthesisUtterance(seg.text);
        utter.lang = 'vi-VN';
        utter.rate = rateRef.current;
        utter.onend = () => {
          if (sessionRef.current === token) stepWeb(idx + 1);
        };
        utter.onerror = () => {
          if (sessionRef.current === token) stopSpeech();
        };
        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utter);
        } catch {
          stopSpeech();
        }
      };
      stepWeb(startIdx);
    },
    [buildQueueFor, onnxReady, pickNextChapterNum, stopSpeech]
  );

  useEffect(() => {
    playSequenceRef.current = playSegmentSequence;
  }, [playSegmentSequence]);

  const startPlayback = useCallback(
    (targetBook: PlayerBook, chapNum: number, mode: AnySpeechMode, startIdx = 0) => {
      setErrorMsg('');
      cancelPlayback();
      const token = sessionRef.current;
      statusRef.current = 'playing';
      bookRef.current = targetBook;
      chapRef.current = chapNum;
      activeModeRef.current = mode;
      if (!visitedRandomRef.current.includes(chapNum)) {
        visitedRandomRef.current.push(chapNum);
      }
      setStatus('playing');
      setBook(targetBook);
      setChapterNum(chapNum);
      setActiveMode(mode);
      setActiveIndex(startIdx);
      void playSegmentSequence(targetBook, chapNum, mode, startIdx, token);
    },
    [cancelPlayback, playSegmentSequence]
  );

  const togglePause = useCallback(() => {
    if (statusRef.current === 'idle') return;
    const seg = queueRef.current[activeIndex];
    const meta = formatNotificationMeta(bookRef.current, chapRef.current, voiceRef.current, seg);
    if (statusRef.current === 'playing') {
      statusRef.current = 'paused';
      setStatus('paused');
      if (onnxReady) {
        pauseOnnxTts();
        setOnnxPlaybackNotification(meta.title, meta.subtitle, false);
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.pause(); } catch {}
      }
    } else {
      statusRef.current = 'playing';
      setStatus('playing');
      if (onnxReady) {
        resumeOnnxTts();
        setOnnxPlaybackNotification(meta.title, meta.subtitle, true);
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.resume(); } catch {}
      }
    }
  }, [activeIndex, onnxReady]);

  const stepSegment = useCallback(
    (delta: number) => {
      const mode = activeModeRef.current;
      if (!mode) return;
      const nextIdx = activeIndex + delta;
      if (nextIdx < 0) return;
      if (nextIdx >= queueRef.current.length) {
        const nextChap = pickNextChapterNum(bookRef.current, chapRef.current);
        onBookChapterChangeRef.current?.(bookRef.current, nextChap);
        startPlayback(bookRef.current, nextChap, mode, 0);
        return;
      }
      cancelPlayback();
      const token = sessionRef.current;
      statusRef.current = 'playing';
      setStatus('playing');
      setActiveIndex(nextIdx);
      void playSegmentSequence(bookRef.current, chapRef.current, mode, nextIdx, token);
    },
    [activeIndex, cancelPlayback, pickNextChapterNum, playSegmentSequence, startPlayback]
  );

  const skipToNextChapter = useCallback(() => {
    const mode = activeModeRef.current;
    if (statusRef.current === 'idle' || !mode) return;
    const nextChap = pickNextChapterNum(bookRef.current, chapRef.current);
    onBookChapterChangeRef.current?.(bookRef.current, nextChap);
    startPlayback(bookRef.current, nextChap, mode, 0);
  }, [pickNextChapterNum, startPlayback]);

  const changeRate = useCallback(
    (nextRate: number) => {
      voiceRatesRef.current[voiceRef.current] = nextRate;
      setRate(nextRate);
      rateRef.current = nextRate;
      if (statusRef.current === 'playing' && activeModeRef.current) {
        cancelPlayback();
        const token = sessionRef.current;
        void playSegmentSequence(
          bookRef.current,
          chapRef.current,
          activeModeRef.current,
          activeIndex,
          token
        );
      }
    },
    [activeIndex, cancelPlayback, playSegmentSequence]
  );

  const changeVoice = useCallback(
    (nextVoice: VoiceId) => {
      manualVoiceRef.current = true;
      if (voiceRef.current === nextVoice) return;
      const nextRate =
        voiceRatesRef.current[nextVoice] ?? VOICE_PROFILES[nextVoice].defaultRate;
      voiceRef.current = nextVoice;
      rateRef.current = nextRate;
      setVoice(nextVoice);
      setRate(nextRate);
      onVoiceChangeRef.current?.(nextVoice);
      if (onnxReady) {
        void warmupOnnxTts(nextVoice).catch(() => {});
      }
      if (statusRef.current === 'playing' && activeModeRef.current) {
        cancelPlayback();
        const token = sessionRef.current;
        void playSegmentSequence(
          bookRef.current,
          chapRef.current,
          activeModeRef.current,
          activeIndex,
          token
        );
      }
    },
    [activeIndex, cancelPlayback, onnxReady, playSegmentSequence]
  );

  const setPlayOrder = useCallback((nextOrder: PlayOrderMode) => {
    setPlayOrderState(nextOrder);
    playOrderRef.current = nextOrder;
  }, []);

  useEffect(() => {
    if (!onnxReady) return;
    return subscribeOnnxTtsActions(action => {
      if (action === 'stop') {
        stopSpeech();
        return;
      }
      if (action === 'pause' && statusRef.current === 'playing') {
        statusRef.current = 'paused';
        setStatus('paused');
        const seg = queueRef.current[0];
        const meta = formatNotificationMeta(bookRef.current, chapRef.current, voiceRef.current, seg);
        setOnnxPlaybackNotification(meta.title, meta.subtitle, false);
      } else if (action === 'resume' && statusRef.current === 'paused') {
        statusRef.current = 'playing';
        setStatus('playing');
        const seg = queueRef.current[0];
        const meta = formatNotificationMeta(bookRef.current, chapRef.current, voiceRef.current, seg);
        setOnnxPlaybackNotification(meta.title, meta.subtitle, true);
      }
    });
  }, [onnxReady, stopSpeech]);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      if (onnxReady) {
        stopOnnxTts();
        stopOnnxForegroundService();
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }, [onnxReady]);

  const value = useMemo<AudioPlayerContextValue>(
    () => ({
      book,
      chapterNum,
      status,
      activeMode,
      activeIndex,
      activeQueue,
      rate,
      voice,
      playOrder,
      highlight,
      errorMsg,
      onnxReady,
      startPlayback,
      togglePause,
      stopSpeech,
      stepSegment,
      skipToNextChapter,
      changeRate,
      changeVoice,
      setPlayOrder,
    }),
    [
      book,
      chapterNum,
      status,
      activeMode,
      activeIndex,
      activeQueue,
      rate,
      voice,
      playOrder,
      highlight,
      errorMsg,
      onnxReady,
      startPlayback,
      togglePause,
      stopSpeech,
      stepSegment,
      skipToNextChapter,
      changeRate,
      changeVoice,
      setPlayOrder,
    ]
  );

  return <AudioPlayerContext.Provider value={value}>{children}</AudioPlayerContext.Provider>;
}

export function useAudioPlayer(): AudioPlayerContextValue {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used inside AudioPlayerProvider');
  }
  return ctx;
}
