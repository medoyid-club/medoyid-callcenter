import type { WebSocket } from 'ws'
import { v4 as uuid } from 'uuid'
import type { AudioMode, ServerMessage, SpeakLang } from './types.js'
import { GeminiTranslateSession } from './gemini-session.js'

export interface TranscriptLine {
  role: 'input' | 'output'
  text: string
  speakerId: string
  speakerName: string
  lang?: string
  at: number
}

export interface Peer {
  id: string
  ws: WebSocket
  name: string
  speakLang: SpeakLang
  audioMode: AudioMode
  roomId: string
  gemini: GeminiTranslateSession | null
}

export interface Room {
  id: string
  peers: Map<string, Peer>
  transcript: TranscriptLine[]
}

const rooms = new Map<string, Room>()

export function getOrCreateRoom(roomId: string): Room {
  let room = rooms.get(roomId)
  if (!room) {
    room = { id: roomId, peers: new Map(), transcript: [] }
    rooms.set(roomId, room)
  }
  return room
}

export function getRoomTranscript(roomId: string): TranscriptLine[] {
  return rooms.get(roomId)?.transcript ?? []
}

function sendJson(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg))
}

function peerList(room: Room, excludeId?: string) {
  return [...room.peers.values()]
    .filter((p) => p.id !== excludeId)
    .map((p) => ({
      peerId: p.id,
      name: p.name,
      speakLang: p.speakLang,
      audioMode: p.audioMode,
    }))
}

function broadcastTranscript(room: Room, line: TranscriptLine): void {
  const msg: ServerMessage = {
    type: 'transcript',
    role: line.role,
    text: line.text,
    speakerId: line.speakerId,
    speakerName: line.speakerName,
    lang: line.lang,
  }
  for (const p of room.peers.values()) {
    sendJson(p.ws, msg)
  }
}

export async function addPeer(
  roomId: string,
  ws: WebSocket,
  name: string,
  speakLang: SpeakLang,
  audioMode: AudioMode,
  apiKey: string,
  onTranslatedAudio: (fromPeerId: string, audio: Buffer) => void,
): Promise<Peer> {
  const room = getOrCreateRoom(roomId)
  if (room.peers.size >= 2) {
    throw new Error('В комнате уже 2 участника. Создайте другую комнату или дождитесь.')
  }

  const peer: Peer = {
    id: uuid(),
    ws,
    name,
    speakLang,
    audioMode,
    roomId,
    gemini: null,
  }

  if (audioMode === 'translate') {
    const gemini = new GeminiTranslateSession(apiKey, speakLang, {
      onAudio: (pcm) => onTranslatedAudio(peer.id, pcm),
      onTranscript: (role, text) => {
        const line: TranscriptLine = {
          role,
          text,
          speakerId: peer.id,
          speakerName: peer.name,
          lang: speakLang,
          at: Date.now(),
        }
        room.transcript.push(line)
        broadcastTranscript(room, line)
      },
      onError: (err) => {
        console.error(`[gemini] peer ${peer.id}:`, err.message)
        sendJson(ws, { type: 'error', message: `Gemini: ${err.message}` })
      },
    })

    await gemini.connect()
    peer.gemini = gemini
  }

  room.peers.set(peer.id, peer)

  for (const other of room.peers.values()) {
    if (other.id === peer.id) continue
    sendJson(other.ws, {
      type: 'peer-joined',
      peerId: peer.id,
      name: peer.name,
      speakLang: peer.speakLang,
      audioMode: peer.audioMode,
    })
  }

  sendJson(ws, {
    type: 'joined',
    peerId: peer.id,
    roomId,
    speakLang,
    audioMode,
    peers: peerList(room, peer.id),
  })

  return peer
}

export function removePeer(peerId: string): void {
  for (const room of rooms.values()) {
    const peer = room.peers.get(peerId)
    if (!peer) continue

    peer.gemini?.close()
    room.peers.delete(peerId)

    for (const other of room.peers.values()) {
      sendJson(other.ws, { type: 'peer-left', peerId })
    }

    if (room.peers.size === 0) rooms.delete(room.id)
    break
  }
}

export function getPeer(peerId: string): Peer | undefined {
  for (const room of rooms.values()) {
    const p = room.peers.get(peerId)
    if (p) return p
  }
  return undefined
}

export function getOtherPeer(peer: Peer): Peer | undefined {
  const room = rooms.get(peer.roomId)
  if (!room) return undefined
  for (const p of room.peers.values()) {
    if (p.id !== peer.id) return p
  }
  return undefined
}

export function relaySignal(from: Peer, data: unknown): void {
  const other = getOtherPeer(from)
  if (!other) return
  sendJson(other.ws, { type: 'signal', from: from.id, data })
}

export function forwardTranslatedAudio(fromPeerId: string, audio: Buffer): void {
  const from = getPeer(fromPeerId)
  if (!from) return
  const other = getOtherPeer(from)
  if (!other || other.ws.readyState !== other.ws.OPEN) return
  other.ws.send(audio)
}

export function forwardMicToGemini(peerId: string, pcm: Buffer): void {
  const peer = getPeer(peerId)
  if (!peer || peer.audioMode !== 'translate') return
  peer.gemini?.sendPcm16k(pcm)
}
