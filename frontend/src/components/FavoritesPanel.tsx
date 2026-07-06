import { useMemo } from 'react'
import type { Favorites, FavSlot, Settings } from '../types'
import { guestUrl, soloUrl, screenSoloUrl, directorUrl, sceneUrl } from '../lib/vdo'
import { CopyButton } from './CopyButton'
import { LinkField } from './LinkField'

interface Props {
  favorites: Favorites
  settings: Settings
  onChange: (fav: Favorites) => void
}

function nextSpeakerId(slots: FavSlot[]): string {
  let max = 0
  for (const s of slots) {
    const m = /^speaker(\d+)$/.exec(s.streamId)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `speaker${max + 1}`
}

export function FavoritesPanel({ favorites, settings, onChange }: Props) {
  const base = settings.vdoBase
  const { roomName, password, slots } = favorites

  const allSolo = useMemo(
    () => slots.map((s) => soloUrl(base, roomName, password, s.streamId)).join('\n'),
    [base, roomName, password, slots],
  )
  const allGuest = useMemo(
    () => slots.map((s) => guestUrl(base, roomName, password, s.streamId, s.label)).join('\n'),
    [base, roomName, password, slots],
  )
  const allScreen = useMemo(
    () => slots.map((s) => screenSoloUrl(base, roomName, password, s.streamId)).join('\n'),
    [base, roomName, password, slots],
  )

  function updateSlot(id: string, patch: Partial<FavSlot>) {
    onChange({ ...favorites, slots: slots.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  }

  function addSlot() {
    const slot: FavSlot = { id: crypto.randomUUID(), streamId: nextSpeakerId(slots), label: '' }
    onChange({ ...favorites, slots: [...slots, slot] })
  }

  function removeSlot(id: string) {
    if (!window.confirm('Удалить слот? Соответствующий источник в vMix станет неиспользуемым.')) return
    onChange({ ...favorites, slots: slots.filter((s) => s.id !== id) })
  }

  return (
    <div className="detail">
      <header className="detail-head">
        <div>
          <h1 className="fav-title">★ Постоянный набор</h1>
          <div className="room-line">
            комната: <code>{roomName}</code>
          </div>
        </div>
      </header>

      <section className="card fav-note">
        <p>
          Эти <b>solo-ссылки настраиваются в vMix один раз</b> — комната и ID слотов
          (<code>speaker1…</code>) постоянные. Каждый эфир просто раздавай гостевые ссылки тем,
          кто сегодня выступает. Имя спикера можно менять — на источник в vMix это не влияет.
        </p>
      </section>

      <section className="card">
        <h3>Постоянная комната</h3>
        <div className="field-row">
          <label>Имя комнаты (менять не нужно — иначе придётся переделывать vMix)</label>
          <input
            className="text-input"
            value={roomName}
            onChange={(e) => onChange({ ...favorites, roomName: e.target.value.trim() })}
          />
        </div>
        <div className="field-row">
          <label>Пароль комнаты</label>
          <input
            className="text-input"
            placeholder="(пусто — пароль VDO.Ninja по умолчанию)"
            value={password}
            onChange={(e) => onChange({ ...favorites, password: e.target.value })}
          />
        </div>
        <LinkField
          label="Режиссёрская комната"
          hint="заходишь ты — общение со спикерами + контроль"
          url={directorUrl(base, roomName, password, true)}
          openable
        />
        <LinkField
          label="Общая сцена (микс комнаты)"
          url={sceneUrl(base, roomName, password)}
          openable
        />
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Слоты ({slots.length})</h3>
          <button className="btn" onClick={addSlot}>
            + Добавить слот
          </button>
        </div>

        <div className="export-actions">
          <CopyButton value={allSolo} label="Копировать все solo (камеры)" />
          <CopyButton value={allScreen} label="Копировать все solo (экраны)" />
          <CopyButton value={allGuest} label="Копировать все гостевые" />
        </div>

        <div className="speakers">
          {slots.map((slot) => (
            <div className="speaker" key={slot.id}>
              <div className="speaker-head">
                <span className="speaker-id slot-badge">{slot.streamId}</span>
                <input
                  className="text-input slot-label"
                  placeholder="Имя спикера (необязательно)"
                  value={slot.label}
                  onChange={(e) => updateSlot(slot.id, { label: e.target.value })}
                />
                <button className="btn btn-ghost btn-sm" onClick={() => removeSlot(slot.id)}>
                  Удалить
                </button>
              </div>
              <LinkField
                label="Ссылка спикеру"
                hint="отдай человеку"
                url={guestUrl(base, roomName, password, slot.streamId, slot.label)}
              />
              <LinkField
                label="Камера — для vMix / OBS / NDI"
                hint="постоянная — настрой в vMix один раз"
                url={soloUrl(base, roomName, password, slot.streamId)}
                openable
              />
              <LinkField
                label="Демонстрация экрана — для vMix"
                hint={`поток "${slot.streamId}:s" — появляется, когда спикер шарит экран`}
                url={screenSoloUrl(base, roomName, password, slot.streamId)}
                openable
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
