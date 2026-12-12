export type VoiceId = 'nam-minh' | 'thuc-doan';

export type VoiceProfile = {
  id: VoiceId;
  label: string;
  speakerId: 0 | 1;
  styleId: number;
  southern: boolean;
  pause: number;
  defaultRate: number;
};

export const VOICE_PROFILES: Record<VoiceId, VoiceProfile> = {
  'nam-minh': {
    id: 'nam-minh',
    label: 'Giọng Nam - Vi',
    speakerId: 0,
    styleId: 0,
    southern: false,
    pause: 1.0,
    defaultRate: 1.0,
  },
  'thuc-doan': {
    id: 'thuc-doan',
    label: 'Giọng Nữ - Vi',
    speakerId: 1,
    styleId: 0,
    southern: true,
    pause: 1.0,
    defaultRate: 1.0,
  },
};
