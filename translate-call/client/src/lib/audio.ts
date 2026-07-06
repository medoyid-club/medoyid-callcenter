const TARGET_RATE = 16000
/** Меньше = ниже задержка захвата, но больше WS-сообщений. */
const CHUNK_MS = 50
const SCRIPT_BUFFER = 2048

function floatTo16BitPCM(float32: Float32Array): ArrayBuffer {
  const buf = new ArrayBuffer(float32.length * 2)
  const view = new DataView(buf)
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]))
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buf
}

/** Захват микрофона → PCM 16 kHz mono, чанки ~50 ms. */
export function startMicCapture(
  stream: MediaStream,
  onChunk: (pcm: ArrayBuffer) => void,
): () => void {
  const ctx = new AudioContext()
  const source = ctx.createMediaStreamSource(stream)
  // ScriptProcessor устарел, но для MVP достаточно и работает везде.
  const processor = ctx.createScriptProcessor(SCRIPT_BUFFER, 1, 1)
  const inputRate = ctx.sampleRate
  const ratio = inputRate / TARGET_RATE
  const samplesPerChunk = Math.floor((TARGET_RATE * CHUNK_MS) / 1000)
  let pending: number[] = []

  processor.onaudioprocess = (ev) => {
    const input = ev.inputBuffer.getChannelData(0)
    let pos = 0
    for (let i = 0; i < input.length; i++) {
      pos += 1
      if (pos >= ratio) {
        pending.push(input[i])
        pos -= ratio
      }
    }
    while (pending.length >= samplesPerChunk) {
      const slice = pending.splice(0, samplesPerChunk)
      onChunk(floatTo16BitPCM(new Float32Array(slice)))
    }
  }

  source.connect(processor)
  const silent = ctx.createGain()
  silent.gain.value = 0
  processor.connect(silent)
  silent.connect(ctx.destination)

  return () => {
    processor.disconnect()
    source.disconnect()
    void ctx.close()
  }
}

/** Воспроизведение PCM 24 kHz mono (выход Gemini Live Translate). */
export class PcmPlayer {
  private ctx: AudioContext
  private nextTime = 0

  constructor() {
    this.ctx = new AudioContext({ sampleRate: 24000 })
  }

  async resume(): Promise<void> {
    if (this.ctx.state === 'suspended') await this.ctx.resume()
  }

  play(pcm: ArrayBuffer): void {
    const int16 = new Int16Array(pcm)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768

    const buffer = this.ctx.createBuffer(1, float32.length, 24000)
    buffer.copyToChannel(float32, 0)
    const src = this.ctx.createBufferSource()
    src.buffer = buffer
    src.connect(this.ctx.destination)

    const now = this.ctx.currentTime
    if (this.nextTime < now) this.nextTime = now
    src.start(this.nextTime)
    this.nextTime += buffer.duration
  }

  close(): void {
    void this.ctx.close()
  }
}
