import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { GeminiTranslateSession } from '../server/src/gemini-session.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env.local'), override: true })

const key = process.env.GEMINI_API_KEY
if (!key) {
  console.error('No GEMINI_API_KEY')
  process.exit(1)
}

const session = new GeminiTranslateSession(key, 'ru', {
  onAudio: (buf) => console.log('audio chunk', buf.length),
  onError: (e) => console.error('error', e.message),
  onClose: () => console.log('closed'),
})

try {
  await session.connect()
  console.log('OK: Gemini Live Translate connected')
  session.close()
  process.exit(0)
} catch (e) {
  console.error('FAIL:', e)
  process.exit(1)
}
