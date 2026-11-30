import { useCallback, useEffect, useState } from 'react'
import { CalendarPanel } from './components/CalendarPanel'
import { ShoppingList } from './components/ShoppingList'
import { TodoList } from './components/TodoList'
import { WeatherPanel } from './components/WeatherPanel'
import { WeeklyMenu } from './components/WeeklyMenu'
import { useAppData } from './hooks/useAppData'
import { useGoogleCalendar } from './hooks/useGoogleCalendar'
import { formatLongDate } from './utils/dates'

type PanelId = 'shopping' | 'todos' | 'weather' | 'calendar' | 'menu'

export default function App() {
  const { data, update } = useAppData()
  const [now, setNow] = useState(() => new Date())
  const [open, setOpen] = useState<PanelId | null>(null)

  const onClientId = useCallback(
    (googleClientId: string) => {
      update((d) => ({ ...d, googleClientId }))
    },
    [update],
  )

  const google = useGoogleCalendar({ onClientId })

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const time = now.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  })

  const openPanel = (id: PanelId) => () => setOpen(id)
  const closePanel = () => setOpen(null)

  const calendarShared = {
    googleConnected: google.connected,
    googleEvents: google.events,
    googleStatus: google.status,
    googleLoading: google.loading,
    onGoogleStatus: google.setStatus,
    onGoogleConnectPopup: google.connectPopup,
    onGoogleConnectRedirect: google.connectRedirect,
    onGoogleDisconnect: google.disconnect,
    calendarCursor: google.cursor,
    onCalendarCursor: google.setCursor,
  }

  return (
    <div className={`app-shell${open ? ' has-overlay' : ''}`}>
      <div className="atmosphere" aria-hidden="true" />

      <header className="app-header">
        <div className="brand-block">
          <p className="brand">Familia</p>
          <h1 className="tagline">Dashboard familiar</h1>
        </div>
        <div className="clock-block">
          <p className="clock-time">{time}</p>
          <p className="clock-date">{formatLongDate(now)}</p>
        </div>
      </header>

      <main className="dashboard-grid">
        <ShoppingList
          items={data.shopping}
          onChange={(shopping) => update((d) => ({ ...d, shopping }))}
          mode="compact"
          onOpen={openPanel('shopping')}
          onClose={closePanel}
        />
        <TodoList
          items={data.todos}
          onChange={(todos) => update((d) => ({ ...d, todos }))}
          mode="compact"
          onOpen={openPanel('todos')}
          onClose={closePanel}
        />
        <WeatherPanel
          location={data.weatherLocation}
          onLocationChange={(weatherLocation) =>
            update((d) => ({ ...d, weatherLocation }))
          }
          mode="compact"
          onOpen={openPanel('weather')}
          onClose={closePanel}
        />
        <CalendarPanel
          events={data.events}
          onChange={(events) => update((d) => ({ ...d, events }))}
          googleClientId={data.googleClientId}
          onGoogleClientIdChange={(googleClientId) =>
            update((d) => ({ ...d, googleClientId }))
          }
          mode="compact"
          onOpen={openPanel('calendar')}
          onClose={closePanel}
          {...calendarShared}
        />
        <WeeklyMenu
          menu={data.menu}
          onChange={(menu) => update((d) => ({ ...d, menu }))}
          mode="compact"
          onOpen={openPanel('menu')}
          onClose={closePanel}
        />
      </main>

      {open && (
        <div className="panel-overlay" role="dialog" aria-modal="true">
          <div
            className="panel-overlay-backdrop"
            role="presentation"
            onClick={closePanel}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') closePanel()
            }}
          />
          <div
            className="panel-overlay-card"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {open === 'shopping' && (
              <ShoppingList
                items={data.shopping}
                onChange={(shopping) => update((d) => ({ ...d, shopping }))}
                mode="expanded"
                onOpen={openPanel('shopping')}
                onClose={closePanel}
              />
            )}
            {open === 'todos' && (
              <TodoList
                items={data.todos}
                onChange={(todos) => update((d) => ({ ...d, todos }))}
                mode="expanded"
                onOpen={openPanel('todos')}
                onClose={closePanel}
              />
            )}
            {open === 'weather' && (
              <WeatherPanel
                location={data.weatherLocation}
                onLocationChange={(weatherLocation) =>
                  update((d) => ({ ...d, weatherLocation }))
                }
                mode="expanded"
                onOpen={openPanel('weather')}
                onClose={closePanel}
              />
            )}
            {open === 'calendar' && (
              <CalendarPanel
                events={data.events}
                onChange={(events) => update((d) => ({ ...d, events }))}
                googleClientId={data.googleClientId}
                onGoogleClientIdChange={(googleClientId) =>
                  update((d) => ({ ...d, googleClientId }))
                }
                mode="expanded"
                onOpen={openPanel('calendar')}
                onClose={closePanel}
                {...calendarShared}
              />
            )}
            {open === 'menu' && (
              <WeeklyMenu
                menu={data.menu}
                onChange={(menu) => update((d) => ({ ...d, menu }))}
                mode="expanded"
                onOpen={openPanel('menu')}
                onClose={closePanel}
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
