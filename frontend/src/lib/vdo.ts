import type { Show, Speaker } from '../types'

type Param = [key: string, value: string | null]

/**
 * Собирает URL VDO.Ninja. value === null  -> параметр пропускается,
 * value === ''   -> параметр-флаг без значения (например, &solo),
 * иначе          -> &key=encoded(value).
 */
function buildUrl(base: string, params: Param[]): string {
  const cleanBase = base.replace(/\/+$/, '')
  const query = params
    .filter(([, v]) => v !== null)
    .map(([k, v]) => (v === '' ? k : `${k}=${encodeURIComponent(v as string)}`))
    .join('&')
  return `${cleanBase}/?${query}`
}

function pw(password: string): Param {
  // Пустой пароль => используем дефолтный пароль VDO.Ninja (параметр не добавляем).
  return password.trim() ? ['password', password.trim()] : ['x', null]
}

export interface LinkOptions {
  /** Режиссёр сразу с включённым микрофоном (&mutespeaker=0). */
  directorUnmuted?: boolean
}

/* ---------- Низкоуровневые билдеры (room + streamId + password) ---------- */

/** Ссылка СПИКЕРУ: вход в комнату + публикация своего потока. label — необязателен. */
export function guestUrl(base: string, room: string, password: string, streamId: string, label?: string): string {
  return buildUrl(base, [
    ['room', room],
    ['push', streamId],
    label && label.trim() ? ['label', label.trim()] : ['x', null],
    pw(password),
  ])
}

/** Изолированная solo-ссылка для vMix / OBS / Electron Capture. Открывает РЕЖИССЁР. */
export function soloUrl(base: string, room: string, password: string, streamId: string): string {
  return buildUrl(base, [
    ['room', room],
    ['view', streamId],
    ['solo', ''],
    pw(password),
  ])
}

/**
 * Solo-ссылка на ДЕМОНСТРАЦИЮ ЭКРАНА спикера.
 * VDO.Ninja даёт экрану отдельный поток с ID вида "<streamID>:s".
 * Двоеточие НЕ кодируем — VDO.Ninja ждёт его в чистом виде (streamId и room и так [a-z0-9]).
 */
export function screenSoloUrl(base: string, room: string, password: string, streamId: string): string {
  const cleanBase = base.replace(/\/+$/, '')
  const parts = [`room=${room}`, `view=${streamId}:s`, 'solo']
  if (password.trim()) parts.push(`password=${encodeURIComponent(password.trim())}`)
  return `${cleanBase}/?${parts.join('&')}`
}

/** Режиссёрская комната: общение со спикерами «за кадром» + контроль. */
export function directorUrl(base: string, room: string, password: string, unmuted = false): string {
  return buildUrl(base, [
    ['director', room],
    unmuted ? ['mutespeaker', '0'] : ['x', null],
    pw(password),
  ])
}

/** Общая сцена (микс всей комнаты) — для захвата в OBS одним источником. */
export function sceneUrl(base: string, room: string, password: string): string {
  return buildUrl(base, [
    ['room', room],
    ['scene', ''],
    pw(password),
  ])
}

/* ---------- Обёртки над сущностью Show/Speaker ---------- */

export function guestLink(base: string, show: Show, speaker: Speaker): string {
  return guestUrl(base, show.roomName, show.password, speaker.streamId, speaker.name)
}

export function soloLink(base: string, show: Show, speaker: Speaker): string {
  return soloUrl(base, show.roomName, show.password, speaker.streamId)
}

export function directorLink(base: string, show: Show, opts: LinkOptions = {}): string {
  return directorUrl(base, show.roomName, show.password, !!opts.directorUnmuted)
}

export function sceneLink(base: string, show: Show): string {
  return sceneUrl(base, show.roomName, show.password)
}

export interface LayoutSpeaker {
  name: string
  streamId: string
  guestUrl: string
  soloUrl: string
  screenUrl: string
}

export interface LayoutExport {
  show: string
  room: string
  directorUrl: string
  sceneUrl: string
  speakers: LayoutSpeaker[]
}

/** JSON-выгрузка раскладки — для vMix, скриптов или Vingester/Electron Capture (NDI). */
export function buildLayout(base: string, show: Show, opts: LinkOptions = {}): LayoutExport {
  return {
    show: show.title,
    room: show.roomName,
    directorUrl: directorLink(base, show, opts),
    sceneUrl: sceneLink(base, show),
    speakers: show.speakers.map((sp) => ({
      name: sp.name,
      streamId: sp.streamId,
      guestUrl: guestLink(base, show, sp),
      soloUrl: soloLink(base, show, sp),
      screenUrl: screenSoloUrl(base, show.roomName, show.password, sp.streamId),
    })),
  }
}
