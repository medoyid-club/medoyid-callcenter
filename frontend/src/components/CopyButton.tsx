import { useState } from 'react'

interface Props {
  value: string
  label?: string
  title?: string
}

export function CopyButton({ value, label = 'Копировать', title }: Props) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Фолбэк для небезопасного контекста (http) — через временный textarea.
      const ta = document.createElement('textarea')
      ta.value = value
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1400)
  }

  return (
    <button className={`btn ${copied ? 'btn-ok' : ''}`} onClick={copy} title={title}>
      {copied ? '✓ Скопировано' : label}
    </button>
  )
}
