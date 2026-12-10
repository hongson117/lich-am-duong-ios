import { DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { prepareOnnxUtterance, splitIntoOnnxChunks } from '../lib/vietnamese-g2p';
import { VOICE_PROFILES, VoiceId, VoiceProfile } from '../lib/voices';

export { VOICE_PROFILES, VoiceId, VoiceProfile };
export type NativeTtsAction = 'pause' | 'resume' | 'stop';
export type BundledBookFilename = 'Dao-Duc-Kinh-81-Chuong.epub' | 'Nam-Hoa-Kinh-22-Thien.epub';

type NamMinhTtsNative = {
  warmup: (voiceKey: string) => Promise<boolean>;
  speak: (
    voiceKey: string,
    phonemeIds: number[],
    toneIds: number[],
    sylPos: number[],
    stressFlat: number[],
    speed: number,
    pause: number
  ) => Promise<string>;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  startForegroundPlayback?: (title: string, subtitle: string, isPlaying: boolean) => void;
  stopForegroundPlayback?: () => void;
  extractBundledBook?: (fileName: string) => Promise<string>;
};

const NativeTts: NamMinhTtsNative | undefined =
  Platform.OS === 'android' || Platform.OS === 'ios'
    ? (NativeModules.NamMinhTts as NamMinhTtsNative | undefined)
    : undefined;

export function isOnnxTtsAvailable(): boolean {
  return Boolean(
    NativeTts &&
      typeof NativeTts.speak === 'function' &&
      typeof NativeTts.stop === 'function'
  );
}

export async function warmupOnnxTts(voice: VoiceId = 'nam-minh'): Promise<boolean> {
  if (!NativeTts?.warmup) return false;
  return NativeTts.warmup(voice);
}

export async function speakTextOnnx(
  text: string,
  voice: VoiceId = 'nam-minh',
  speed = 0.96,
  isCancelled: () => boolean = () => false
): Promise<'completed' | 'stopped'> {
  if (!NativeTts) return 'stopped';
  const profile = VOICE_PROFILES[voice] ?? VOICE_PROFILES['nam-minh'];
  const chunks = splitIntoOnnxChunks(text, 175, profile.southern);
  for (let i = 0; i < chunks.length; i++) {
    if (isCancelled()) return 'stopped';
    const utt = prepareOnnxUtterance(chunks[i], profile.southern);
    if (utt.phonemeIds.length <= 2) continue;
    const status = await NativeTts.speak(
      profile.id,
      utt.phonemeIds,
      utt.toneIds,
      utt.sylPos,
      utt.stressFlat,
      speed,
      profile.pause
    );
    if (status === 'stopped' || isCancelled()) {
      return 'stopped';
    }
    if (i + 1 < chunks.length && !isCancelled()) {
      await new Promise(resolve => setTimeout(resolve, 180));
    }
  }
  return isCancelled() ? 'stopped' : 'completed';
}

export function pauseOnnxTts(): void {
  NativeTts?.pause();
}

export function resumeOnnxTts(): void {
  NativeTts?.resume();
}

export function stopOnnxTts(): void {
  NativeTts?.stop();
}

export function setOnnxPlaybackNotification(title: string, subtitle: string, isPlaying: boolean): void {
  NativeTts?.startForegroundPlayback?.(title, subtitle, isPlaying);
}

export function stopOnnxForegroundService(): void {
  NativeTts?.stopForegroundPlayback?.();
}

export function subscribeOnnxTtsActions(onAction: (action: NativeTtsAction) => void): () => void {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return () => {};
  const emitter =
    Platform.OS === 'ios' && NativeModules.NamMinhTts
      ? new NativeEventEmitter(NativeModules.NamMinhTts)
      : DeviceEventEmitter;
  const sub = emitter.addListener('NamMinhTtsAction', action => {
    if (action === 'pause' || action === 'resume' || action === 'stop') {
      onAction(action);
    }
  });
  return () => sub.remove();
}

export async function extractBundledEpub(fileName: BundledBookFilename): Promise<string> {
  if (!NativeTts?.extractBundledBook) {
    throw new Error('Tính năng xuất file EPUB hoạt động trên ứng dụng di động.');
  }
  return NativeTts.extractBundledBook(fileName);
}
