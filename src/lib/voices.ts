export type VoiceId = 'nam-minh' | 'thuc-doan';

export type VoiceProfile = {
  id: VoiceId;
  label: string;
  southern: boolean;
  pause: number;
  defaultRate: number;
};

export const VOICE_PROFILES: Record<VoiceId, VoiceProfile> = {
  'nam-minh': {
    id: 'nam-minh',
    label: 'Nam Minh',
    southern: false,
    pause: 1.15,
    defaultRate: 1.0,
  },
  'thuc-doan': {
    id: 'thuc-doan',
    label: 'Thục Đoan',
    southern: true,
    pause: 0.98,
    defaultRate: 0.9,
  },
};
