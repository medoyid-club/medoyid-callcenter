export type SpeakLang = 'ru' | 'en'
export type AudioMode = 'translate' | 'original'

export const LANG_LABELS: Record<SpeakLang, string> = {
  ru: 'Русский',
  en: 'English',
}

/** BCP-47 код целевого языка для Gemini Live Translate. */
export function targetLangCode(speak: SpeakLang): string {
  return speak === 'ru' ? 'en' : 'ru'
}

export type ClientMessage =
  | { type: 'join'; roomId: string; name: string; speakLang: SpeakLang; audioMode?: AudioMode }
  | { type: 'signal'; data: unknown }
  | { type: 'ping' }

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
