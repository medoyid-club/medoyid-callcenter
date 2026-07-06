export interface Speaker {
  id: string
  name: string
  /** Стабильный stream ID — используется и в push (гостю), и в view (в vMix). */
  streamId: string
}

export interface Show {
  id: string
  title: string
  /** Имя комнаты VDO.Ninja (room=...). */
  roomName: string
  /** Пароль комнаты. Пустая строка = пароль по умолчанию у VDO.Ninja. */
  password: string
  speakers: Speaker[]
  createdAt: number
}

export interface Settings {
  /** Базовый URL VDO.Ninja (или self-hosted инстанса). */
  vdoBase: string
}

/** Постоянный слот спикера в «Избранном» (фиксированный streamId под настройку vMix). */
export interface FavSlot {
  id: string
  /** Фиксированный stream ID, например speaker1 — НЕ меняется, чтобы vMix не переделывать. */
  streamId: string
  /** Отображаемое имя текущего спикера (можно менять; на solo-ссылку не влияет). */
  label: string
}

/** «Избранное» — постоянный набор ссылок: одна фиксированная комната + слоты speaker1…N. */
export interface Favorites {
  roomName: string
  password: string
  slots: FavSlot[]
}

export interface AppState {
  shows: Show[]
  favorites: Favorites
  settings: Settings
  selectedShowId: string | null
}
