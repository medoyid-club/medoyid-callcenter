import { useRef, useState } from 'react'

import { createRoot } from 'react-dom/client'

import { useTranslateCall } from './hooks/useTranslateCall'

import { AUDIO_MODE_LABELS, LANG_LABELS, type AudioMode, type SpeakLang } from './types'

import './styles.css'



function Lobby({

  onJoin,

}: {

  onJoin: (room: string, name: string, lang: SpeakLang, audioMode: AudioMode) => void

}) {

  const [room, setRoom] = useState(() => {

    const p = new URLSearchParams(location.search)

    return p.get('room') ?? 'call1'

  })

  const [name, setName] = useState('')

  const [lang, setLang] = useState<SpeakLang>('ru')

  const [audioMode, setAudioMode] = useState<AudioMode>('translate')



  return (

    <div className="lobby">

      <h1>Translate Call</h1>

      <p className="sub">Видеозвонок с переводом речи RU ↔ EN (Gemini Live Translate)</p>



      <label>

        Ваше имя

        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Алексей" />

      </label>



      <label>

        Код комнаты

        <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="call1" />

      </label>



      <fieldset>

        <legend>Я говорю на</legend>

        {(['ru', 'en'] as const).map((l) => (

          <label key={l} className="radio">

            <input

              type="radio"

              name="lang"

              checked={lang === l}

              onChange={() => setLang(l)}

            />

            {LANG_LABELS[l]}

          </label>

        ))}

      </fieldset>



      <fieldset>

        <legend>Режим звука</legend>

        {(['translate', 'original'] as const).map((m) => (

          <label key={m} className="radio">

            <input

              type="radio"

              name="audioMode"

              checked={audioMode === m}

              onChange={() => setAudioMode(m)}

            />

            {AUDIO_MODE_LABELS[m]}

          </label>

        ))}

      </fieldset>



      <button

        className="btn-primary"

        disabled={!name.trim()}

        onClick={() => onJoin(room.trim() || 'call1', name.trim(), lang, audioMode)}

      >

        Войти в звонок

      </button>



      <p className="hint">

        Отправьте собеседнику ту же ссылку с тем же кодом комнаты.

        {audioMode === 'translate' ? (

          <>

            <br />

            В режиме перевода выберите <b>другой</b> язык и рекомендуем наушники.

          </>

        ) : (

          <>

            <br />

            В режиме оригинального звука оба участника слышат друг друга напрямую.

          </>

        )}

      </p>

    </div>

  )

}



function CallView({

  roomId,

  name,

  speakLang,

  audioMode,

  onLeave,

}: {

  roomId: string

  name: string

  speakLang: SpeakLang

  audioMode: AudioMode

  onLeave: () => void

}) {

  const localRef = useRef<HTMLVideoElement>(null)

  const localScreenRef = useRef<HTMLVideoElement>(null)

  const remoteRef = useRef<HTMLVideoElement>(null)

  const remoteScreenRef = useRef<HTMLVideoElement>(null)



  const {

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

  } = useTranslateCall(

    roomId,

    name,

    speakLang,

    audioMode,

    localRef,

    localScreenRef,

    remoteRef,

    remoteScreenRef,

  )



  const shareUrl = `${location.origin}${location.pathname}?room=${encodeURIComponent(roomId)}`

  const hasScreen = sharingScreen || remoteSharingScreen



  return (

    <div className="call">

      <header className="call-head">

        <div>

          <strong>Комната:</strong> {roomId}

          <span className="pill">{LANG_LABELS[speakLang]}</span>

          <span className="pill">{AUDIO_MODE_LABELS[audioMode]}</span>

          {peerName && <span className="pill ok">↔ {peerName}</span>}

        </div>

        <div className="status">{error ?? status}</div>

        <button

          className={`btn-ghost ${sharingScreen ? 'btn-active' : ''}`}

          type="button"

          onClick={toggleScreenShare}

        >

          {sharingScreen ? '■ Остановить экран' : '⎘ Показать экран'}

        </button>

        <button className="btn-ghost" onClick={onLeave}>

          Выйти

        </button>

      </header>



      <div className={`call-media${hasScreen ? ' call-media--screen' : ''}`}>
        <div className="screen-main" hidden={!hasScreen}>
          <video
            ref={localScreenRef}
            autoPlay
            playsInline
            muted
            className="screen-video"
            hidden={!sharingScreen}
          />
          <video
            ref={remoteScreenRef}
            autoPlay
            playsInline
            className="screen-video"
            hidden={sharingScreen || !remoteSharingScreen}
          />
          <span className="screen-label">
            {sharingScreen ? `Ваш экран (${name})` : `Экран: ${peerName ?? 'Собеседник'}`}
          </span>
        </div>
        <div className="call-tiles">
          <div className="tile">
            <video ref={localRef} autoPlay playsInline muted />
            <span>Вы ({name})</span>
          </div>
          <div className="tile">
            <video ref={remoteRef} autoPlay playsInline />
            <span>{peerName ?? 'Собеседник'}</span>
          </div>
        </div>
      </div>



      {audioMode === 'translate' && (

        <div className="transcript-section">

          <div className="transcript-head">

            <h3>Субтитры / транскрипция</h3>

            <div className="transcript-actions">

              <button

                type="button"

                className="btn-ghost"

                disabled={!transcripts.length}

                onClick={downloadTranscript}

              >

                Сохранить .txt

              </button>

              <button

                type="button"

                className="btn-ghost"

                disabled={!transcripts.length || summaryLoading}

                onClick={() => void generateSummary()}

              >

                {summaryLoading ? 'Анализ…' : 'Резюме (ИИ)'}

              </button>

            </div>

          </div>

          <div className="transcripts">

            {transcripts.length === 0 ? (

              <p className="muted">Транскрипция появится во время разговора…</p>

            ) : (

              transcripts.map((line, i) => (

                <div key={i} className={`line ${line.role}`}>

                  <span className="tag">{line.role === 'input' ? line.speakerName : 'перевод'}</span>

                  {line.text}

                </div>

              ))

            )}

          </div>

          {summary && (

            <div className="summary-box">

              <h4>Резюме разговора</h4>

              <p>{summary}</p>

            </div>

          )}

        </div>

      )}



      <div className="share">

        <span>Ссылка для собеседника:</span>

        <code>{shareUrl}</code>

        <button

          onClick={() => navigator.clipboard.writeText(shareUrl)}

          type="button"

        >

          Копировать

        </button>

      </div>

    </div>

  )

}



function App() {

  const [session, setSession] = useState<{

    roomId: string

    name: string

    speakLang: SpeakLang

    audioMode: AudioMode

  } | null>(null)



  if (!session) {

    return (

      <Lobby

        onJoin={(roomId, name, speakLang, audioMode) =>

          setSession({ roomId, name, speakLang, audioMode })

        }

      />

    )

  }



  return (

    <CallView

      roomId={session.roomId}

      name={session.name}

      speakLang={session.speakLang}

      audioMode={session.audioMode}

      onLeave={() => setSession(null)}

    />

  )

}



createRoot(document.getElementById('root')!).render(<App />)

