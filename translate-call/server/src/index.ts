import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import express from 'express'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import type { AudioMode, ClientMessage, SpeakLang } from './types.js'
import {
  addPeer,
  forwardMicToGemini,
  forwardTranslatedAudio,
  getPeer,
  getRoomTranscript,
  relaySignal,
  removePeer,
} from './rooms.js'
import { generateCallSummary } from './summary.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Ключи из корня репозитория: D:\work\CallCenter\.env.local
dotenv.config({ path: path.resolve(__dirname, '../../../.env.local'), override: true })
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true })

const PORT = Number(process.env.TRANSLATE_CALL_PORT) || 3100
const GEMINI_API_KEY = process.env.GEMINI_API_KEY

if (!GEMINI_API_KEY) {
  console.error('GEMINI_API_KEY не найден. Добавьте его в D:\\work\\CallCenter\\.env.local')
  process.exit(1)
}

const app = express()
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: 'gemini-3.5-live-translate-preview' })
})

app.post('/api/summary', async (req, res) => {
  try {
    const { transcript, roomId } = req.body as { transcript?: string; roomId?: string }

    let text = typeof transcript === 'string' ? transcript.trim() : ''
    if (!text && roomId) {
      const lines = getRoomTranscript(roomId.trim())
      text = lines
        .map((l) => `[${l.speakerName}] (${l.role}): ${l.text}`)
        .join('\n')
    }

    const summary = await generateCallSummary(GEMINI_API_KEY, text)
    res.json({ summary })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    res.status(500).json({ error: message })
  }
})

const distClient = path.resolve(__dirname, '../../dist/client')
app.use(express.static(distClient))
app.get('*', (_req, res) => {
  res.sendFile(path.join(distClient, 'index.html'), (err) => {
    if (err) res.status(404).send('Client not built. Run npm run dev or npm run build.')
  })
})

const server = createServer(app)
const wss = new WebSocketServer({ server, path: '/ws' })

const wsToPeerId = new WeakMap<import('ws').WebSocket, string>()

wss.on('connection', (ws) => {
  ws.on('message', async (raw, isBinary) => {
    if (isBinary) {
      const peerId = wsToPeerId.get(ws)
      if (peerId) forwardMicToGemini(peerId, Buffer.from(raw as Buffer))
      return
    }

    let msg: ClientMessage
    try {
      msg = JSON.parse(raw.toString()) as ClientMessage
    } catch {
      return
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }))
      return
    }

    if (msg.type === 'join') {
      const roomId = msg.roomId.trim().slice(0, 32) || 'default'
      const name = msg.name.trim().slice(0, 40) || 'Guest'
      const speakLang = msg.speakLang as SpeakLang
      const audioMode: AudioMode = msg.audioMode === 'original' ? 'original' : 'translate'
      if (speakLang !== 'ru' && speakLang !== 'en') {
        ws.send(JSON.stringify({ type: 'error', message: 'Язык: ru или en' }))
        return
      }

      try {
        const peer = await addPeer(
          roomId,
          ws,
          name,
          speakLang,
          audioMode,
          GEMINI_API_KEY,
          forwardTranslatedAudio,
        )
        wsToPeerId.set(ws, peer.id)
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e)
        ws.send(JSON.stringify({ type: 'error', message }))
      }
      return
    }

    if (msg.type === 'signal') {
      const peerId = wsToPeerId.get(ws)
      if (!peerId) return
      const peer = getPeer(peerId)
      if (peer) relaySignal(peer, msg.data)
    }
  })

  ws.on('close', () => {
    const peerId = wsToPeerId.get(ws)
    if (peerId) {
      removePeer(peerId)
      wsToPeerId.delete(ws)
    }
  })
})

server.listen(PORT, () => {
  console.log(`Translate Call server → http://localhost:${PORT}`)
  console.log(`WebSocket → ws://localhost:${PORT}/ws`)
})
