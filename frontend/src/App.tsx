import { useEffect, useState } from 'react'
import type { AppState, Favorites, Show } from './types'
import { loadState, saveState } from './lib/storage'
import { makeId, makeRoomName } from './lib/id'
import { ShowDetail } from './components/ShowDetail'
import { FavoritesPanel } from './components/FavoritesPanel'

type View = 'favorites' | 'show'

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState())
  const [newTitle, setNewTitle] = useState('')
  const [showSettings, setShowSettings] = useState(false)
  const [view, setView] = useState<View>('favorites')

  useEffect(() => {
    saveState(state)
  }, [state])

  const selected = state.shows.find((s) => s.id === state.selectedShowId) ?? null

  function createShow(e: React.FormEvent) {
    e.preventDefault()
    const title = newTitle.trim() || 'Новое шоу'
    const show: Show = {
      id: makeId(),
      title,
      roomName: makeRoomName(title),
      password: '',
      speakers: [],
      createdAt: Date.now(),
    }
    setState((s) => ({ ...s, shows: [show, ...s.shows], selectedShowId: show.id }))
    setNewTitle('')
    setView('show')
  }

  function updateFavorites(fav: Favorites) {
    setState((s) => ({ ...s, favorites: fav }))
  }

  function updateShow(updated: Show) {
    setState((s) => ({
      ...s,
      shows: s.shows.map((sh) => (sh.id === updated.id ? updated : sh)),
    }))
  }

  function deleteShow(id: string) {
    setState((s) => ({
      ...s,
      shows: s.shows.filter((sh) => sh.id !== id),
      selectedShowId: s.selectedShowId === id ? null : s.selectedShowId,
    }))
    setView('favorites')
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-dot" />
          <div>
            <div className="brand-title">VDO.Ninja</div>
            <div className="brand-sub">панель режиссёра</div>
          </div>
        </div>

        <button
          className={`show-item fav-item ${view === 'favorites' ? 'active' : ''}`}
          onClick={() => setView('favorites')}
        >
          <span className="show-item-title">★ Постоянный набор</span>
          <span className="show-item-meta">{state.favorites.slots.length} слотов · для vMix</span>
        </button>

        <form className="create-show" onSubmit={createShow}>
          <input
            className="text-input"
            placeholder="Название шоу"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <button className="btn btn-primary" type="submit">
            + Создать шоу
          </button>
        </form>

        <nav className="show-list">
          {state.shows.length === 0 && <p className="muted small">Пока нет разовых шоу</p>}
          {state.shows.map((sh) => (
            <button
              key={sh.id}
              className={`show-item ${view === 'show' && sh.id === state.selectedShowId ? 'active' : ''}`}
              onClick={() => {
                setState((s) => ({ ...s, selectedShowId: sh.id }))
                setView('show')
              }}
            >
              <span className="show-item-title">{sh.title}</span>
              <span className="show-item-meta">{sh.speakers.length} спикеров</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button className="btn btn-ghost btn-block" onClick={() => setShowSettings((v) => !v)}>
            ⚙ Настройки
          </button>
          {showSettings && (
            <div className="settings-pop">
              <label>VDO.Ninja base URL</label>
              <input
                className="text-input"
                value={state.settings.vdoBase}
                onChange={(e) =>
                  setState((s) => ({ ...s, settings: { ...s.settings, vdoBase: e.target.value } }))
                }
              />
              <p className="muted small">Для self-hosted инстанса укажи свой домен.</p>
            </div>
          )}
        </div>
      </aside>

      <main className="main">
        {view === 'favorites' ? (
          <FavoritesPanel
            favorites={state.favorites}
            settings={state.settings}
            onChange={updateFavorites}
          />
        ) : selected ? (
          <ShowDetail
            show={selected}
            settings={state.settings}
            onChange={updateShow}
            onDelete={deleteShow}
          />
        ) : (
          <div className="empty">
            <h2>Создай шоу, чтобы начать</h2>
            <p className="muted">
              Введи название слева → получишь комнату. Затем добавляй спикеров: для каждого
              появится <b>одна ссылка для него</b> и <b>solo-ссылка для vMix/OBS/NDI</b>.
            </p>
          </div>
        )}
      </main>
    </div>
  )
}
