import { useCallback, useEffect, useRef, useState } from 'react'
import type { AudioMode, ServerMessage, SpeakLang, TranscriptLine } from '../types'
import { PcmPlayer, startMicCapture } from '../lib/audio'

function wsUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.host}/ws`
}

function formatTranscriptForExport(lines: TranscriptLine[]): string {
  return lines
    .map((l) => {
      const role = l.role === 'input' ? 'сказал' : 'перевод'
      const time = new Date(l.at).toLocaleTimeString()
      return `[${time}] ${l.speakerName} (${role}): ${l.text}`
    })
    .join('\n')
}

type VideoRole = 'camera' | 'screen'

function videoTrackRole(track: MediaStreamTrack): VideoRole {
  if (track.kind !== 'video') return 'camera'
  const settings = track.getSettings() as MediaTrackSettings & { displaySurface?: string }
  if (settings.displaySurface) return 'screen'
  const label = track.label.toLowerCase()
  if (/screen|window|monitor|display|entire|tab|capture/.test(label)) return 'screen'
  return 'camera'
}

function bindVideo(el: HTMLVideoElement | null, track: MediaStreamTrack | null, muted = false): void {
  if (!el) return
  if (!track) {
    el.srcObject = null
    return
  }
  el.muted = muted
  el.srcObject = new MediaStream([track])
  void el.play().catch(() => {})
}

export function useTranslateCall(
  roomId: string,
  name: string,
  speakLang: SpeakLang,
  audioMode: AudioMode,
  localVideoRef: React.RefObject<HTMLVideoElement | null>,
  localScreenRef: React.RefObject<HTMLVideoElement | null>,
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>,
  remoteScreenRef: React.RefObject<HTMLVideoElement | null>,
) {
  const [status, setStatus] = useState('Подключение…')
  const [error, setError] = useState<string | null>(null)
  const [peerName, setPeerName] = useState<string | null>(null)
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([])
  const [summary, setSummary] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [remoteSharingScreen, setRemoteSharingScreen] = useState(false)

  const wsRef = useRef<WebSocket | null>(null)
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const playerRef = useRef<PcmPlayer | null>(null)
  const peerIdRef = useRef<string | null>(null)
  const stopMicRef = useRef<(() => void) | null>(null)
  const cameraVideoTrackRef = useRef<MediaStreamTrack | null>(null)
  const screenTrackRef = useRef<MediaStreamTrack | null>(null)
  const screenSenderRef = useRef<RTCRtpSender | null>(null)
  const remoteCameraTrackRef = useRef<MediaStreamTrack | null>(null)
  const remoteScreenTrackRef = useRef<MediaStreamTrack | null>(null)
  const [sharingScreen, setSharingScreen] = useState(false)

  const renegotiate = useCallback(async () => {
    const pc = pcRef.current
    const ws = wsRef.current
    if (!pc || !ws || pc.signalingState !== 'stable') return
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    ws.send(JSON.stringify({ type: 'signal', data: offer }))
  }, [])

  const refreshLocalVideos = useCallback(() => {
    bindVideo(localVideoRef.current, cameraVideoTrackRef.current, true)
    bindVideo(localScreenRef.current, screenTrackRef.current, true)
  }, [localVideoRef, localScreenRef])

  const refreshRemoteVideos = useCallback(() => {
    bindVideo(remoteVideoRef.current, remoteCameraTrackRef.current)
    bindVideo(remoteScreenRef.current, remoteScreenTrackRef.current)
  }, [remoteVideoRef, remoteScreenRef])

  useEffect(() => {
    refreshLocalVideos()
  }, [sharingScreen, remoteSharingScreen, refreshLocalVideos])

  useEffect(() => {
    refreshRemoteVideos()
  }, [sharingScreen, remoteSharingScreen, refreshRemoteVideos])

  const setupWebRTC = useCallback(async (ws: WebSocket) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    })
    pcRef.current = pc
    remoteCameraTrackRef.current = null
    remoteScreenTrackRef.current = null

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        ws.send(JSON.stringify({ type: 'signal', data: { candidate: ev.candidate } }))
      }
    }

    pc.ontrack = (ev) => {
      if (ev.track.kind === 'audio') {
        const stream = ev.streams[0] ?? new MediaStream([ev.track])
        if (remoteVideoRef.current) {
          const existing = remoteVideoRef.current.srcObject as MediaStream | null
          if (existing) {
            for (const t of existing.getAudioTracks()) existing.removeTrack(t)
            existing.addTrack(ev.track)
          } else {
            remoteVideoRef.current.srcObject = stream
          }
        }
        return
      }

      if (ev.track.kind !== 'video') return

      const role = videoTrackRole(ev.track)
      if (role === 'screen') {
        remoteScreenTrackRef.current = ev.track
        setRemoteSharingScreen(true)
        bindVideo(remoteScreenRef.current, ev.track)
      } else {
        remoteCameraTrackRef.current = ev.track
        bindVideo(remoteVideoRef.current, ev.track)
      }

      ev.track.onended = () => {
        if (videoTrackRole(ev.track) === 'screen') {
          remoteScreenTrackRef.current = null
          setRemoteSharingScreen(false)
          bindVideo(remoteScreenRef.current, null)
        } else if (remoteCameraTrackRef.current === ev.track) {
          remoteCameraTrackRef.current = null
          bindVideo(remoteVideoRef.current, null)
        }
      }
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720, facingMode: 'user' },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    localStreamRef.current = stream
    const camTrack = stream.getVideoTracks()[0] ?? null
    cameraVideoTrackRef.current = camTrack
    refreshLocalVideos()

    for (const track of stream.getVideoTracks()) {
      pc.addTrack(track, stream)
    }

    if (audioMode === 'original') {
      for (const track of stream.getAudioTracks()) {
        pc.addTrack(track, stream)
      }
    } else {
      playerRef.current = new PcmPlayer()
      await playerRef.current.resume()
      stopMicRef.current = startMicCapture(stream, (pcm) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(pcm)
      })
    }
  }, [audioMode, localVideoRef, remoteVideoRef, remoteScreenRef, refreshLocalVideos])

  const handleSignal = useCallback(async (data: RTCSessionDescriptionInit | { candidate: RTCIceCandidateInit }) => {
    const pc = pcRef.current
    if (!pc) return

    if ('candidate' in data && data.candidate) {
      await pc.addIceCandidate(data.candidate)
      return
    }
    if ('type' in data && data.type === 'offer') {
      await pc.setRemoteDescription(data)
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      wsRef.current?.send(JSON.stringify({ type: 'signal', data: answer }))
      return
    }
    if ('type' in data && data.type === 'answer') {
      await pc.setRemoteDescription(data)
    }
  }, [])

  const createOffer = useCallback(async () => {
    const pc = pcRef.current
    const ws = wsRef.current
    if (!pc || !ws) return
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    ws.send(JSON.stringify({ type: 'signal', data: offer }))
  }, [])

  const stopScreenShare = useCallback(async () => {
    const screen = screenTrackRef.current
    const sender = screenSenderRef.current
    const pc = pcRef.current

    if (screen) {
      screen.stop()
      screenTrackRef.current = null
    }
    if (sender && pc) {
      pc.removeTrack(sender)
      screenSenderRef.current = null
    }
    bindVideo(localScreenRef.current, null)
    setSharingScreen(false)
    refreshLocalVideos()
    await renegotiate()
  }, [localScreenRef, renegotiate, refreshLocalVideos])

  const startScreenShare = useCallback(async () => {
    const pc = pcRef.current
    if (!pc || screenTrackRef.current) return
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 15 },
        audio: false,
      })
      const screenTrack = display.getVideoTracks()[0]
      if (!screenTrack) return

      const screenStream = new MediaStream([screenTrack])
      screenTrackRef.current = screenTrack
      screenSenderRef.current = pc.addTrack(screenTrack, screenStream)

      setSharingScreen(true)
      // После setState React смонтирует video — привязка в useEffect/refreshLocalVideos
      requestAnimationFrame(() => {
        bindVideo(localScreenRef.current, screenTrack, true)
      })

      screenTrack.onended = () => {
        void stopScreenShare()
      }

      await renegotiate()
    } catch {
      /* пользователь отменил выбор экрана */
    }
  }, [localScreenRef, stopScreenShare, renegotiate])

  const toggleScreenShare = useCallback(() => {
    if (sharingScreen) void stopScreenShare()
    else void startScreenShare()
  }, [sharingScreen, stopScreenShare, startScreenShare])

  const downloadTranscript = useCallback(() => {
    if (!transcripts.length) return
    const blob = new Blob([formatTranscriptForExport(transcripts)], {
      type: 'text/plain;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transcript-${roomId}-${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }, [transcripts, roomId])

  const generateSummary = useCallback(async () => {
    setSummaryLoading(true)
    setSummary(null)
    try {
      const transcript = formatTranscriptForExport(transcripts)
      const res = await fetch('/api/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, roomId }),
      })
      const data = (await res.json()) as { summary?: string; error?: string }
      if (!res.ok) throw new Error(data.error ?? 'Ошибка генерации резюме')
      setSummary(data.summary ?? '')
    } catch (e) {
      setSummary(e instanceof Error ? e.message : String(e))
    } finally {
      setSummaryLoading(false)
    }
  }, [transcripts, roomId])

  useEffect(() => {
    let cancelled = false

    async function run() {
      try {
        const ws = new WebSocket(wsUrl())
        ws.binaryType = 'arraybuffer'
        wsRef.current = ws

        ws.onopen = () => {
          ws.send(JSON.stringify({ type: 'join', roomId, name, speakLang, audioMode }))
        }

        ws.onmessage = async (ev) => {
          if (ev.data instanceof ArrayBuffer) {
            if (audioMode === 'translate') {
              await playerRef.current?.resume()
              playerRef.current?.play(ev.data)
            }
            return
          }

          const msg = JSON.parse(ev.data as string) as ServerMessage

          if (msg.type === 'error') {
            setError(msg.message)
            setStatus('Ошибка')
            return
          }

          if (msg.type === 'joined') {
            peerIdRef.current = msg.peerId
            setStatus(msg.peers.length ? 'Собеседник найден' : 'Ждём собеседника…')
            if (msg.peers[0]) setPeerName(msg.peers[0].name)

            if (!pcRef.current) await setupWebRTC(ws)

            if (msg.peers.length > 0) await createOffer()
            return
          }

          if (msg.type === 'peer-joined') {
            setPeerName(msg.name)
            setStatus('Собеседник подключился')
            if (!pcRef.current) await setupWebRTC(ws)
            return
          }

          if (msg.type === 'peer-left') {
            setPeerName(null)
            setStatus('Собеседник отключился')
            setRemoteSharingScreen(false)
            remoteCameraTrackRef.current = null
            remoteScreenTrackRef.current = null
            bindVideo(remoteVideoRef.current, null)
            bindVideo(remoteScreenRef.current, null)
            return
          }

          if (msg.type === 'transcript') {
            setTranscripts((prev) => [
              ...prev,
              {
                role: msg.role,
                text: msg.text,
                speakerId: msg.speakerId,
                speakerName: msg.speakerName,
                lang: msg.lang,
                at: Date.now(),
              },
            ])
            return
          }

          if (msg.type === 'signal') {
            await handleSignal(msg.data as RTCSessionDescriptionInit)
          }
        }

        ws.onerror = () => {
          if (!cancelled) setError('Ошибка WebSocket')
        }

        ws.onclose = () => {
          if (!cancelled) setStatus('Отключено')
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    }

    void run()

    return () => {
      cancelled = true
      screenTrackRef.current?.stop()
      stopMicRef.current?.()
      playerRef.current?.close()
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      pcRef.current?.close()
      wsRef.current?.close()
    }
  }, [roomId, name, speakLang, audioMode, setupWebRTC, createOffer, handleSignal, remoteVideoRef, remoteScreenRef])

  return {
    status,
    error,
    peerName,
    sharingScreen,
    remoteSharingScreen,
    toggleScreenShare,
    transcripts,
    downloadTranscript,
    generateSummary,
    summary,
    summaryLoading,
    audioMode,
  }
}
