import { useMemo, useState } from 'react'
import type { Settings, Show, Speaker } from '../types'
import { makeRoomName, makeStreamId } from '../lib/id'
import {
  buildLayout,
  directorLink,
  guestLink,
  sceneLink,
  soloLink,
  screenSoloUrl,
} from '../lib/vdo'
import { CopyButton } from './CopyButton'
import { LinkField } from './LinkField'

interface Props {
  show: Show
  settings: Settings
  onChange: (show: Show) => void
  onDelete: (id: string) => void
}

export function ShowDetail({ show, settings, onChange, onDelete }: Props) {
  const [newSpeaker, setNewSpeaker] = useState('')
  const [directorUnmuted, setDirectorUnmuted] = useState(true)
  const base = settings.vdoBase

  const layoutJson = useMemo(
    () => JSON.stringify(buildLayout(base, show, { directorUnmuted }), null, 2),
    [base, show, directorUnmuted],
  )

  function addSpeaker(e: React.FormEvent) {
    e.preventDefault()
    const name = newSpeaker.trim()
    if (!name) return
    const taken = new Set(show.speakers.map((s) => s.streamId))
    const speaker: Speaker = {
      id: crypto.randomUUID(),
      name,
      streamId: makeStreamId(name, taken),
    }
    onChange({ ...show, speakers: [...show.speakers, speaker] })
    setNewSpeaker('')
  }

  function removeSpeaker(id: string) {
    onChange({ ...show, speakers: show.speakers.filter((s) => s.id !== id) })
  }

  function regenerateRoom() {
    const ok = window.confirm(
      'Сменить имя комнаты? Все ранее разосланные ссылки этого шоу перестанут работать — ' +
        'их нужно будет раздать заново.',
    )
    if (!ok) return
    onChange({ ...show, roomName: makeRoomName(show.title) })
  }

  function downloadLayout() {
    const blob = new Blob([layoutJson], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${show.roomName}-layout.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="detail">
      <header className="detail-head">
        <div>
          <input
            className="title-input"
            value={show.title}
            onChange={(e) => onChange({ ...show, title: e.target.value })}
          />
          <div className="room-line">
            комната: <code>{show.roomName}</code>
            <button
              className="btn btn-ghost btn-sm room-regen"
              onClick={regenerateRoom}
              title="Сгенерировать новое имя комнаты (старые ссылки перестанут работать)"
            >
              ↻ Пересоздать
            </button>
          </div>
        </div>
        <button className="btn btn-danger" onClick={() => onDelete(show.id)}>
          Удалить шоу
        </button>
      </header>

      <section className="card">
        <h3>Настройки комнаты</h3>
        <div className="field-row">
          <label>Пароль комнаты</label>
          <input
            className="text-input"
            placeholder="(пусто — пароль VDO.Ninja по умолчанию)"
            value={show.password}
            onChange={(e) => onChange({ ...show, password: e.target.value })}
          />
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={directorUnmuted}
            onChange={(e) => setDirectorUnmuted(e.target.checked)}
          />
          Режиссёр заходит с включённым микрофоном
        </label>
      </section>

      <section className="card">
        <h3>Ссылки режиссёра</h3>
        <LinkField
          label="Режиссёрская комната"
          hint="открываешь ты — общение со спикерами + контроль (в эфир не попадаешь)"
          url={directorLink(base, show, { directorUnmuted })}
          openable
        />
        <LinkField
          label="Общая сцена (микс комнаты)"
          hint="для захвата всей комнаты одним источником в OBS"
          url={sceneLink(base, show)}
          openable
        />
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Спикеры ({show.speakers.length})</h3>
        </div>
        <form className="add-speaker" onSubmit={addSpeaker}>
          <input
            className="text-input"
            placeholder="Имя спикера"
            value={newSpeaker}
            onChange={(e) => setNewSpeaker(e.target.value)}
          />
          <button className="btn btn-primary" type="submit">
            + Добавить
          </button>
        </form>

        {show.speakers.length === 0 && (
          <p className="muted">Добавь спикеров — для каждого появится ссылка для него и ссылка для vMix.</p>
        )}

        <div className="speakers">
          {show.speakers.map((sp) => (
            <div className="speaker" key={sp.id}>
              <div className="speaker-head">
                <span className="speaker-name">{sp.name}</span>
                <span className="speaker-id">id: {sp.streamId}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => removeSpeaker(sp.id)}>
                  Удалить
                </button>
              </div>
              <LinkField
                label="Ссылка спикеру"
                hint="одна ссылка — отдай человеку, больше ничего не нужно"
                url={guestLink(base, show, sp)}
                copyLabel="Копировать"
              />
              <LinkField
                label="Камера — для vMix / OBS / NDI"
                hint="добавь как Browser-источник в vMix или открой в Electron Capture для NDI"
                url={soloLink(base, show, sp)}
                openable
                copyLabel="Копировать"
              />
              <LinkField
                label="Демонстрация экрана — для vMix"
                hint={`поток "${sp.streamId}:s" — когда спикер шарит экран`}
                url={screenSoloUrl(base, show.roomName, show.password, sp.streamId)}
                openable
                copyLabel="Копировать"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h3>Экспорт раскладки (NDI / vMix / скрипты)</h3>
        <p className="muted">
          JSON со всеми ссылками. Удобно скормить в Vingester/Electron Capture для получения NDI-источников
          или просто держать под рукой при настройке vMix.
        </p>
        <div className="export-actions">
          <CopyButton value={layoutJson} label="Копировать JSON" />
          <button className="btn" onClick={downloadLayout}>
            Скачать layout.json
          </button>
        </div>
        <pre className="json-preview">{layoutJson}</pre>
      </section>
    </div>
  )
}
