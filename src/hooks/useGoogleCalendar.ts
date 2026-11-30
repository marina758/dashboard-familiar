import { useCallback, useEffect, useState } from 'react'
import {
  compareGoogleEvents,
  connectGoogle,
  consumeRedirectToken,
  disconnectGoogle,
  fetchGoogleEvents,
  readStoredToken,
  startGoogleRedirect,
  type GoogleCalEvent,
} from '../googleCalendar'

type Options = {
  onClientId?: (clientId: string) => void
}

/**
 * Estado Google compartido entre vista compacta y expandida.
 * Evita que OAuth en el overlay deje el dashboard sin token/eventos.
 */
export function useGoogleCalendar(options: Options = {}) {
  const [token, setToken] = useState<string | null>(() => readStoredToken())
  const [events, setEvents] = useState<GoogleCalEvent[]>([])
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })

  useEffect(() => {
    try {
      const redirected = consumeRedirectToken()
      if (redirected) {
        console.info('[Google Calendar] token vía redirect')
        setToken(redirected)
        setStatus('Conectado con Google (sin popup).')
      }
    } catch (err: unknown) {
      console.error('[Google Calendar] error en redirect', err)
      setStatus(
        err instanceof Error ? err.message : 'Error al volver de Google',
      )
    }
  }, [])

  useEffect(() => {
    if (!token) {
      setEvents([])
      return
    }

    let cancelled = false
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const nextYear = month === 11 ? year + 1 : year
    const nextMonth = month === 11 ? 0 : month + 1

    setLoading(true)
    console.info('[Google Calendar] fetch start', {
      range: `${year}-${month + 1} .. ${nextYear}-${nextMonth + 1}`,
      hasToken: true,
    })

    Promise.all([
      fetchGoogleEvents(token, year, month),
      fetchGoogleEvents(token, nextYear, nextMonth),
    ])
      .then(([current, next]) => {
        if (cancelled) return
        const merged = new Map<string, GoogleCalEvent>()
        for (const ev of [...current, ...next]) merged.set(ev.id, ev)
        const list = [...merged.values()].sort(compareGoogleEvents)
        setEvents(list)
        setLoading(false)
        setStatus(
          list.length === 0
            ? 'Google conectado, sin eventos en este mes/próximo (calendario principal vacío, otro calendario, o Calendar API sin datos).'
            : `Google conectado · ${list.length} evento${list.length === 1 ? '' : 's'}`,
        )
        console.info('[Google Calendar] fetch OK', { count: list.length })
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const message =
          err instanceof Error ? err.message : 'Error al leer Google Calendar'
        console.error('[Google Calendar] fetch FAIL', err)
        setEvents([])
        setLoading(false)
        setStatus(message)
        if (message.includes('expirada')) setToken(null)
      })

    return () => {
      cancelled = true
    }
  }, [token, cursor])

  const saveClientId = options.onClientId

  const connectPopup = useCallback(
    async (clientId: string) => {
      saveClientId?.(clientId)
      setStatus('Abriendo popup de Google…')
      const access = await connectGoogle(clientId)
      setToken(access)
      setStatus('Conectado con Google. Cargando eventos…')
      return access
    },
    [saveClientId],
  )

  const connectRedirect = useCallback(
    (clientId: string) => {
      saveClientId?.(clientId)
      setStatus('Redirigiendo a Google…')
      startGoogleRedirect(clientId)
    },
    [saveClientId],
  )

  const disconnect = useCallback(() => {
    disconnectGoogle()
    setToken(null)
    setEvents([])
    setStatus(null)
  }, [])

  return {
    token,
    connected: Boolean(token),
    events,
    status,
    setStatus,
    loading,
    cursor,
    setCursor,
    connectPopup,
    connectRedirect,
    disconnect,
  }
}
