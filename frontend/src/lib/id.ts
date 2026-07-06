const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

function transliterate(input: string): string {
  let out = ''
  for (const ch of input.toLowerCase()) {
    out += ch in TRANSLIT ? TRANSLIT[ch] : ch
  }
  return out
}

/**
 * Stream ID и имя комнаты: строго [a-z0-9], без разделителей —
 * чтобы push и view гарантированно совпадали, а VDO.Ninja не ругалась
 * на «не-AlphaNumeric» символы в room name.
 */
export function streamSlug(input: string): string {
  return transliterate(input).replace(/[^a-z0-9]+/g, '')
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

export function randomSuffix(length = 4): string {
  let out = ''
  const arr = new Uint32Array(length)
  crypto.getRandomValues(arr)
  for (let i = 0; i < length; i++) out += ALPHABET[arr[i] % ALPHABET.length]
  return out
}

export function makeId(): string {
  return `${Date.now().toString(36)}-${randomSuffix(6)}`
}

export function makeRoomName(title: string): string {
  // VDO.Ninja допускает в имени комнаты только буквы/цифры (остальное заменяет на "_"),
  // поэтому используем строго [a-z0-9] без разделителей.
  const base = streamSlug(title) || 'show'
  return `${base}${randomSuffix(4)}`
}

/** Уникальный (в пределах комнаты) stream ID на основе имени спикера. */
export function makeStreamId(name: string, taken: Set<string>): string {
  const base = streamSlug(name) || 'spk'
  let candidate = base
  while (candidate.length < 1 || taken.has(candidate)) {
    candidate = `${base}${randomSuffix(3)}`
  }
  return candidate
}
