import { CopyButton } from './CopyButton'

interface Props {
  label: string
  url: string
  hint?: string
  /** Показывать кнопку «Открыть» (новое окно) — для vMix/Electron Capture/NDI. */
  openable?: boolean
  /** Подпись на кнопке копирования. */
  copyLabel?: string
}

export function LinkField({ label, url, hint, openable, copyLabel }: Props) {
  return (
    <div className="linkfield">
      <div className="linkfield-head">
        <span className="linkfield-label">{label}</span>
        {hint && <span className="linkfield-hint">{hint}</span>}
      </div>
      <div className="linkfield-row">
        <input className="linkfield-input" readOnly value={url} onFocus={(e) => e.target.select()} />
        <CopyButton value={url} label={copyLabel ?? 'Копировать'} />
        {openable && (
          <button
            className="btn btn-ghost"
            onClick={() => window.open(url, '_blank', 'noopener')}
            title="Открыть в новом окне (для vMix / Electron Capture)"
          >
            Открыть
          </button>
        )}
      </div>
    </div>
  )
}
