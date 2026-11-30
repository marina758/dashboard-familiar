import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  currentOrigin,
  loadGis,
  suggestedAuthorizedOrigins,
  suggestedRedirectUris,
  validateClientId,
  type GoogleCalEvent,
} from '../googleCalendar'
import { newId } from '../storage'
import type { CalendarEvent } from '../types'
import {
  dayHeading,
  formatMonthYear,
  monthGrid,
  toISODate,
  todayAndTomorrow,
  weekdayLabels,
} from '../utils/dates'
import { PanelFrame, type ViewMode } from './PanelFrame'

type Props = {
  events: CalendarEvent[]
  onChange: (events: CalendarEvent[]) => void
  googleClientId: string
  onGoogleClientIdChange: (clientId: string) => void
  mode: ViewMode
  onOpen: () => void
  onClose: () => void
  /** Estado Google compartido (App) */
  googleConnected: boolean
  googleEvents: GoogleCalEvent[]
  googleStatus: string | null
  googleLoading: boolean
  onGoogleStatus: (msg: string | null) => void
  onGoogleConnectPopup: (clientId: string) => Promise<string>
  onGoogleConnectRedirect: (clientId: string) => void
  onGoogleDisconnect: () => void
  calendarCursor: Date
  onCalendarCursor: (d: Date) => void
}

export function CalendarPanel({
  events,
  onChange,
  googleClientId,
  onGoogleClientIdChange,
  mode,
  onOpen,
  onClose,
  googleConnected,
  googleEvents,
  googleStatus,
  googleLoading,
  onGoogleStatus,
  onGoogleConnectPopup,
  onGoogleConnectRedirect,
  onGoogleDisconnect,
  calendarCursor,
  onCalendarCursor,
}: Props) {
  const today = useMemo(() => new Date(), [])
  const [todayDate, tomorrowDate] = useMemo(
    () => todayAndTomorrow(today),
    [today],
  )
  const todayIso = toISODate(todayDate)
  const tomorrowIso = toISODate(tomorrowDate)

  const compact = mode === 'compact'

  const [selected, setSelected] = useState(todayIso)
  const [title, setTitle] = useState('')
  const [showGoogleSetup, setShowGoogleSetup] = useState(() => !compact)
  const [clientDraft, setClientDraft] = useState(googleClientId)
  const [connectBusy, setConnectBusy] = useState(false)
  const [gisStatus, setGisStatus] = useState<string | null>(null)

  const year = calendarCursor.getFullYear()
  const month = calendarCursor.getMonth()
  const cells = useMemo(() => monthGrid(year, month), [year, month])

  useEffect(() => {
    setClientDraft(googleClientId)
  }, [googleClientId])

  useEffect(() => {
    if (!compact && !googleConnected) setShowGoogleSetup(true)
  }, [compact, googleConnected])

  useEffect(() => {
    if (compact) return
    let cancelled = false
    setConnectBusy(false)
    setGisStatus('Cargando Google Identity…')
    loadGis()
      .then(() => {
        if (!cancelled) setGisStatus('Google Identity listo')
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : 'No se pudo cargar Google Identity'
        console.error('[Google OAuth] GIS load failed', err)
        if (!cancelled) {
          setGisStatus(null)
          onGoogleStatus(
            `${message}. Revisá red / bloqueadores. Podés usar «Conectar sin popup».`,
          )
        }
      })

    const onPageShow = () => setConnectBusy(false)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      cancelled = true
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [compact, onGoogleStatus])

  // Si llegamos por redirect con token, abrir el calendario expandido
  useEffect(() => {
    if (!compact) return
    if (googleConnected && googleStatus?.includes('sin popup')) {
      onOpen()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function eventsForDay(iso: string) {
    const local = events
      .filter((e) => e.date === iso)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const google = googleEvents
      .filter((e) => e.date === iso)
      .sort((a, b) => (a.timeLabel ?? '').localeCompare(b.timeLabel ?? ''))
    return { local, google }
  }

  const selectedEvents = eventsForDay(selected)
  const eventDates = useMemo(() => {
    const set = new Set(events.map((e) => e.date))
    for (const g of googleEvents) set.add(g.date)
    return set
  }, [events, googleEvents])

  const nearGoogleCount = useMemo(() => {
    return googleEvents.filter(
      (e) => e.date === todayIso || e.date === tomorrowIso,
    ).length
  }, [googleEvents, todayIso, tomorrowIso])

  function shiftMonth(delta: number) {
    onCalendarCursor(new Date(year, month + delta, 1))
  }

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    const value = title.trim()
    if (!value) return
    onChange([
      ...events,
      {
        id: newId(),
        date: selected,
        title: value,
        createdAt: new Date().toISOString(),
      },
    ])
    setTitle('')
  }

  function remove(id: string) {
    onChange(events.filter((ev) => ev.id !== id))
  }

  function requireClientId(): string | null {
    const raw = clientDraft.trim()
    if (!raw) {
      const msg =
        'Pegá el Client ID en el campo de arriba (termina en .apps.googleusercontent.com) y volvé a tocar el botón.'
      console.warn('[Google OAuth] UI: Client ID vacío')
      onGoogleStatus(msg)
      return null
    }
    try {
      const id = validateClientId(raw)
      onGoogleClientIdChange(id)
      return id
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Client ID inválido'
      console.warn('[Google OAuth] UI: Client ID inválido', err)
      onGoogleStatus(msg)
      return null
    }
  }

  async function handleConnect() {
    console.info('[Google OAuth] UI: click Popup')
    const id = requireClientId()
    if (!id) return

    setConnectBusy(true)
    try {
      await onGoogleConnectPopup(id)
      setShowGoogleSetup(false)
    } catch (err: unknown) {
      console.error('[Google OAuth] UI: falló popup', err)
      onGoogleStatus(
        err instanceof Error ? err.message : 'No se pudo conectar',
      )
    } finally {
      setConnectBusy(false)
    }
  }

  function handleConnectRedirect() {
    console.info('[Google OAuth] UI: click Conectar sin popup')
    const id = requireClientId()
    if (!id) return
    setConnectBusy(true)
    try {
      onGoogleConnectRedirect(id)
    } catch (err: unknown) {
      setConnectBusy(false)
      onGoogleStatus(
        err instanceof Error ? err.message : 'No se pudo iniciar redirect',
      )
    }
  }

  function copyOrigin() {
    const origin = currentOrigin()
    void navigator.clipboard?.writeText(origin).then(
      () => onGoogleStatus(`Origen copiado: ${origin}`),
      () => onGoogleStatus(`Origen actual: ${origin}`),
    )
  }

  function renderDayBlock(date: Date, iso: string) {
    const { local, google } = eventsForDay(iso)
    const empty = local.length === 0 && google.length === 0
    return (
      <div key={iso} className="cal-near-day">
        <p className="cal-selected-label">{dayHeading(date, todayDate)}</p>
        <ul className="event-list">
          {empty && <li className="empty-hint">Sin eventos.</li>}
          {google.map((ev) => (
            <li key={ev.id} className="is-google">
              <span>
                {ev.timeLabel ? (
                  <span className="event-time">{ev.timeLabel} </span>
                ) : null}
                {ev.title}
                <span className="event-source">Google</span>
              </span>
            </li>
          ))}
          {local.map((ev) => (
            <li key={ev.id}>
              <span>{ev.title}</span>
              {!compact && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => remove(ev.id)}
                  aria-label={`Eliminar ${ev.title}`}
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <PanelFrame
      id="cal-title"
      title="Calendario"
      className="panel-calendar"
      mode={mode}
      onOpen={onOpen}
      onClose={onClose}
      meta={
        compact
          ? googleConnected
            ? `Hoy · Mañana · Google ${nearGoogleCount}`
            : 'Hoy · Mañana'
          : formatMonthYear(year, month)
      }
    >
      {!compact && (
        <>
          <div className="month-nav month-nav-expanded">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => shiftMonth(-1)}
              aria-label="Mes anterior"
            >
              ‹
            </button>
            <span className="month-label">{formatMonthYear(year, month)}</span>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => shiftMonth(1)}
              aria-label="Mes siguiente"
            >
              ›
            </button>
          </div>

          <div className="google-cal-bar">
            {googleConnected ? (
              <>
                <span className="google-cal-badge">Google · solo lectura</span>
                <button
                  type="button"
                  className="btn-text"
                  onClick={onGoogleDisconnect}
                >
                  Desconectar
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn-text"
                onClick={() => setShowGoogleSetup((v) => !v)}
              >
                {showGoogleSetup
                  ? 'Ocultar conexión'
                  : 'Conectar Google Calendar'}
              </button>
            )}
            {gisStatus && !googleConnected && (
              <span className="panel-meta">{gisStatus}</span>
            )}
            {googleLoading && (
              <span className="panel-meta">Cargando eventos…</span>
            )}
          </div>

          {googleStatus && (
            <p className="empty-hint google-cal-status" role="alert">
              {googleStatus}
            </p>
          )}

          {showGoogleSetup && !googleConnected && (
            <div className="google-cal-setup">
              <p className="google-cal-help">
                1) Pegá el Client ID · 2) Tocá <strong>Popup</strong> o{' '}
                <strong>Conectar sin popup</strong>. Necesitás{' '}
                <strong>Google Calendar API → Enable</strong> en el mismo
                proyecto.
              </p>
              <p className="google-cal-origin">
                <strong>Origen actual:</strong>{' '}
                <code>{currentOrigin() || '(desconocido)'}</code>{' '}
                <button type="button" className="btn-text" onClick={copyOrigin}>
                  Copiar
                </button>
              </p>
              <details className="google-cal-details">
                <summary>Checklist Google Cloud</summary>
                <ol className="google-cal-checklist">
                  <li>
                    <strong>API Library → Google Calendar API → Enable</strong>{' '}
                    (sin esto OAuth puede andar y no hay eventos)
                  </li>
                  <li>
                    Testing → <strong>Usuarios de prueba</strong> → tu Gmail
                  </li>
                  <li>
                    Cliente tipo <strong>Aplicación web</strong>
                  </li>
                  <li>
                    Client ID termina en{' '}
                    <code>.apps.googleusercontent.com</code>
                  </li>
                  <li>
                    URI redirección:{' '}
                    {suggestedRedirectUris().map((u) => (
                      <code key={u} className="google-origin-chip">
                        {u}
                      </code>
                    ))}
                  </li>
                  <li>
                    Orígenes JS:{' '}
                    {suggestedAuthorizedOrigins().map((o) => (
                      <code key={o} className="google-origin-chip">
                        {o}
                      </code>
                    ))}
                  </li>
                </ol>
              </details>
              <form
                className="add-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  void handleConnect()
                }}
              >
                <input
                  type="text"
                  value={clientDraft}
                  onChange={(e) => {
                    setClientDraft(e.target.value)
                    if (googleStatus?.includes('Pegá el Client ID')) {
                      onGoogleStatus(null)
                    }
                  }}
                  placeholder="Client ID …apps.googleusercontent.com"
                  aria-label="Google OAuth Client ID"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="btn-primary btn-primary-text"
                  disabled={connectBusy}
                >
                  {connectBusy ? '…' : 'Popup'}
                </button>
              </form>
              <button
                type="button"
                className="btn-more google-redirect-btn"
                disabled={connectBusy}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleConnectRedirect()
                }}
              >
                Conectar sin popup
              </button>
            </div>
          )}

          <div className="cal-grid" role="grid" aria-label="Días del mes">
            {weekdayLabels().map((d) => (
              <div key={d} className="cal-weekday" role="columnheader">
                {d}
              </div>
            ))}
            {cells.map((date, i) => {
              if (!date) {
                return <div key={`empty-${i}`} className="cal-cell is-empty" />
              }
              const iso = toISODate(date)
              const isToday = iso === todayIso
              const isSelected = iso === selected
              const hasEvents = eventDates.has(iso)
              return (
                <button
                  key={iso}
                  type="button"
                  role="gridcell"
                  className={[
                    'cal-cell',
                    isToday ? 'is-today' : '',
                    isSelected ? 'is-selected' : '',
                    hasEvents ? 'has-events' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelected(iso)}
                  aria-label={`${date.getDate()} de ${formatMonthYear(year, month)}`}
                  aria-selected={isSelected}
                >
                  <span>{date.getDate()}</span>
                </button>
              )
            })}
          </div>

          <div className="cal-day-detail">
            <p className="cal-selected-label">
              Eventos del {selected.split('-').reverse().join('/')}
            </p>
            <form className="add-row" onSubmit={handleAdd}>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Agregar evento local…"
                aria-label="Nuevo evento familiar"
                autoComplete="off"
              />
              <button type="submit" className="btn-primary" aria-label="Agregar">
                +
              </button>
            </form>
            <ul className="event-list">
              {selectedEvents.local.length === 0 &&
                selectedEvents.google.length === 0 && (
                  <li className="empty-hint">Sin eventos este día.</li>
                )}
              {selectedEvents.google.map((ev) => (
                <li key={ev.id} className="is-google">
                  <span>
                    {ev.timeLabel ? (
                      <span className="event-time">{ev.timeLabel} </span>
                    ) : null}
                    {ev.title}
                    <span className="event-source">Google</span>
                  </span>
                </li>
              ))}
              {selectedEvents.local.map((ev) => (
                <li key={ev.id}>
                  <span>{ev.title}</span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => remove(ev.id)}
                    aria-label={`Eliminar ${ev.title}`}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {compact && (
        <div className="cal-compact">
          {googleConnected && (
            <p className="cal-compact-note">
              Google · {nearGoogleCount} hoy/mañana
              {googleLoading ? ' · cargando…' : ''}
            </p>
          )}
          {googleStatus && (
            <p className="empty-hint google-cal-status" role="alert">
              {googleStatus}
            </p>
          )}
          {renderDayBlock(todayDate, todayIso)}
          {renderDayBlock(tomorrowDate, tomorrowIso)}
        </div>
      )}
    </PanelFrame>
  )
}
