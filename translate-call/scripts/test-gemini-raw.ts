import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import WebSocket from 'ws'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env.local'), override: true })

const key = process.env.GEMINI_API_KEY!
const url =
  'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent' +
  `?key=${encodeURIComponent(key)}`

const ws = new WebSocket(url)

ws.on('open', () => {
  console.log('open')
  ws.send(
    JSON.stringify({
      setup: {
        model: 'models/gemini-3.5-live-translate-preview',
        generationConfig: {
          responseModalities: ['AUDIO'],
          translationConfig: {
            targetLanguageCode: 'en',
            echoTargetLanguage: false,
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
    }),
  )
})

ws.on('message', (d) => console.log('MSG:', d.toString().slice(0, 800)))
ws.on('error', (e) => console.error('ERR:', e))
ws.on('close', (code, reason) => console.log('CLOSE:', code, reason.toString()))

setTimeout(() => process.exit(0), 15000)
