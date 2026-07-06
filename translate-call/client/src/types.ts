export type SpeakLang = 'ru' | 'en'
export type AudioMode = 'translate' | 'original'

export const LANG_LABELS: Record<SpeakLang, string> = {
  ru: 'Русский',
  en: 'English',
}

export const AUDIO_MODE_LABELS: Record<AudioMode, string> = {
  translate: 'С переводом (RU ↔ EN)',
  original: 'Оригинальный звук (без перевода)',
}

export interface TranscriptLine {
  role: 'input' | 'output'
  text: string
  speakerId: string
  speakerName: string
  lang?: string
  at: number
}

export type ServerMessage =
  | {
      type: 'joined'
      peerId: string
      roomId: string
      speakLang: SpeakLang
      audioMode: AudioMode
      peers: { peerId: string; name: string; speakLang: SpeakLang; audioMode: AudioMode }[]
    }
  | {
      type: 'peer-joined'
      peerId: string
      name: string
      speakLang: SpeakLang
      audioMode: AudioMode
    }
  | { type: 'peer-left'; peerId: string }
  | { type: 'signal'; from: string; data: unknown }
  | {
      type: 'transcript'
      role: 'input' | 'output'
      text: string
      speakerId: string
      speakerName: string
      lang?: string
    }
  | { type: 'error'; message: string }
  | { type: 'pong' }
