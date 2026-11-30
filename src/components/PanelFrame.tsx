import type { ReactNode } from 'react'

export type ViewMode = 'compact' | 'expanded'

type Props = {
  id: string
  title: string
  mode: ViewMode
  meta?: ReactNode
  onOpen?: () => void
  onClose?: () => void
  className: string
  children: ReactNode
  footer?: ReactNode
}

export function PanelFrame({
  id,
  title,
  mode,
  meta,
  onOpen,
  onClose,
  className,
  children,
  footer,
}: Props) {
  const compact = mode === 'compact'

  return (
    <section
      className={`panel ${className}${compact ? ' is-compact' : ' is-expanded'}`}
      aria-labelledby={id}
    >
      <header className="panel-header">
        <div className="panel-heading">
          {compact && onOpen ? (
            <button type="button" className="panel-title-btn" onClick={onOpen}>
              <h2 id={id}>{title}</h2>
            </button>
          ) : (
            <h2 id={id}>{title}</h2>
          )}
          {meta ? <span className="panel-meta">{meta}</span> : null}
        </div>
        <div className="panel-actions">
          {compact && onOpen ? (
            <button type="button" className="btn-more" onClick={onOpen}>
              Ver más
            </button>
          ) : null}
          {!compact && onClose ? (
            <button type="button" className="btn-more" onClick={onClose}>
              Volver
            </button>
          ) : null}
        </div>
      </header>
      <div className="panel-body">{children}</div>
      {footer}
    </section>
  )
}
