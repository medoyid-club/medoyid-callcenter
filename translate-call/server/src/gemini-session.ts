import WebSocket from 'ws'
import type { SpeakLang } from './types.js'
import { targetLangCode } from './types.js'

const MODEL = 'gemini-3.5-live-translate-preview'

export interface GeminiSessionCallbacks {
  onAudio: (pcm24k: Buffer) => void
  onTranscript?: (role: 'input' | 'output', text: string) => void
  onError?: (err: Error) => void
  onClose?: () => void
}

export class GeminiTranslateSession {
  private ws: WebSocket | null = null
  private closed = false
  private ready = false

  constructor(
    private apiKey: string,
    private speakLang: SpeakLang,
    private callbacks: GeminiSessionCallbacks,
  ) {}

  connect(): Promise<void> {
    const target = targetLangCode(this.speakLang)
    const url =
      'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent' +
      `?key=${encodeURIComponent(this.apiKey)}`

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url)
      this.ws = ws

      const fail = (err: Error) => {
        if (!this.closed) {
          this.callbacks.onError?.(err)
          reject(err)
        }
      }

      ws.on('open', () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: `models/${MODEL}`,
              generationConfig: {
                responseModalities: ['AUDIO'],
                translationConfig: {
                  targetLanguageCode: target,
                  echoTargetLanguage: false,
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
          }),
        )
      })

      ws.on('message', (raw) => {
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw.toString()) as Record<string, unknown>
        } catch {
          return
        }

        if (msg.setupComplete !== undefined) {
          this.ready = true
          resolve()
          return
        }

        const serverContent = msg.serverContent as Record<string, unknown> | undefined
        if (!serverContent) return

        const inputTx = serverContent.inputTranscription as { text?: string } | undefined
        if (inputTx?.text) this.callbacks.onTranscript?.('input', inputTx.text)

        const outputTx = serverContent.outputTranscription as { text?: string } | undefined
        if (outputTx?.text) this.callbacks.onTranscript?.('output', outputTx.text)

        const modelTurn = serverContent.modelTurn as { parts?: { inlineData?: { data?: string } }[] } | undefined
        const parts = modelTurn?.parts
        if (!parts) return
        for (const part of parts) {
          const b64 = part.inlineData?.data
          if (b64) this.callbacks.onAudio(Buffer.from(b64, 'base64'))
        }
      })

      ws.on('error', (e) => fail(e instanceof Error ? e : new Error(String(e))))

      ws.on('close', (code, reason) => {
        const why = reason?.toString() || `code ${code}`
        if (!this.closed && !this.ready) fail(new Error(why))
        if (!this.closed) this.callbacks.onClose?.()
      })
    })
  }

  sendPcm16k(chunk: Buffer): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.ready) return
    this.ws.send(
      JSON.stringify({
        realtimeInput: {
          audio: {
            mimeType: 'audio/pcm;rate=16000',
            data: chunk.toString('base64'),
          },
        },
      }),
    )
  }

  close(): void {
    this.closed = true
    this.ready = false
    try {
      this.ws?.close()
    } catch {
      /* ignore */
    }
    this.ws = null
  }
}
