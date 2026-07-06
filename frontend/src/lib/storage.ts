import type { AppState, Favorites, Settings } from '../types'
import { makeRoomName } from './id'

const STORAGE_KEY = 'vdo-director-panel:v1'

const DEFAULT_SETTINGS: Settings = {
  vdoBase: import.meta.env.VITE_VDO_BASE?.trim() || 'https://vdo.ninja',
}

/** Постоянный набор по умолчанию: своя комната + 6 слотов speaker1…speaker6. */
export function makeDefaultFavorites(): Favorites {
  return {
    roomName: makeRoomName('studio'),
    password: '',
    slots: Array.from({ length: 6 }, (_, i) => ({
      id: crypto.randomUUID(),
      streamId: `speaker${i + 1}`,
      label: '',
    })),
  }
}

function defaultState(): AppState {
  return {
    shows: [],
    favorites: makeDefaultFavorites(),
    settings: DEFAULT_SETTINGS,
    selectedShowId: null,
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as Partial<AppState>
    return {
      shows: parsed.shows ?? [],
      favorites: parsed.favorites ?? makeDefaultFavorites(),
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      selectedShowId: parsed.selectedShowId ?? null,
    }
  } catch {
    return defaultState()
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage недоступен (приватный режим и т.п.) — молча игнорируем
  }
}
