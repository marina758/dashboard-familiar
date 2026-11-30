export type GoogleCalEvent = {
  id: string
  date: string // YYYY-MM-DD
  title: string
  timeLabel: string | null // e.g. "14:30" or null if all-day
  /** Epoch ms for chronological sort (all-day ≈ local midnight). */
  startMs: number
}

/** Ascending by date, then start time (all-day first that day). */
export function compareGoogleEvents(
  a: GoogleCalEvent,
  b: GoogleCalEvent,
): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date)
  if (a.startMs !== b.startMs) return a.startMs - b.startMs
  return a.title.localeCompare(b.title, 'es')
}

type TokenResponse = {
  access_token?: string
  error?: string
  error_description?: string
  expires_in?: number
}

type TokenClient = {
  requestAccessToken: (override?: { prompt?: string }) => void
}

type GisError = {
  type?: string
  message?: string
  name?: string
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            callback: (response: TokenResponse) => void
            error_callback?: (err: GisError) => void
          }) => TokenClient
          revoke: (token: string, done?: () => void) => void
        }
      }
    }
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client'
const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly'
const TOKEN_KEY = 'fridge-dashboard:google-token'
const CLIENT_ID_KEY = 'fridge-dashboard:google-client-id'
const REDIRECT_STATE = 'fridge-dashboard-google-redirect'
const CONNECT_TIMEOUT_MS = 45_000

let gisPromise: Promise<void> | null = null

function oauthLog(message: string, detail?: unknown): void {
  if (detail !== undefined) {
    console.info(`[Google OAuth] ${message}`, detail)
  } else {
    console.info(`[Google OAuth] ${message}`)
  }
}

function oauthWarn(message: string, detail?: unknown): void {
  if (detail !== undefined) {
    console.warn(`[Google OAuth] ${message}`, detail)
  } else {
    console.warn(`[Google OAuth] ${message}`)
  }
}

export function currentOrigin(): string {
  if (typeof window === 'undefined') return ''
  return window.location.origin
}

/** Orígenes típicos a autorizar en Google Cloud para este entorno. */
export function suggestedAuthorizedOrigins(): string[] {
  const current = currentOrigin()
  const base = new Set<string>([
    // Google docs: para localhost hay que poner host SIN puerto y CON puerto
    'http://localhost',
    'http://localhost:5173',
    'http://127.0.0.1',
    'http://127.0.0.1:5173',
  ])
  if (current) base.add(current)
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    base.add('http://172.30.0.2:5173')
  }
  return [...base]
}

export function suggestedRedirectUris(): string[] {
  const current = currentOrigin()
  const uris = new Set<string>([
    'http://localhost:5173/',
    'http://127.0.0.1:5173/',
  ])
  if (current) {
    uris.add(`${current}/`)
    uris.add(current)
  }
  return [...uris]
}

/** Valida forma típica de Client ID web (no Client Secret). */
export function validateClientId(raw: string): string {
  const id = raw.trim()
  if (!id) throw new Error('Falta el Client ID de Google')
  if (/\s/.test(id)) {
    throw new Error(
      'El Client ID tiene espacios. Pegá solo el ID, sin comillas ni espacios.',
    )
  }
  if (id.startsWith('GOCSPX-') || id.length < 20) {
    throw new Error(
      'Eso parece un Client Secret u otro valor. Necesitás el Client ID (termina en .apps.googleusercontent.com).',
    )
  }
  if (!id.endsWith('.apps.googleusercontent.com')) {
    throw new Error(
      'El Client ID debería terminar en .apps.googleusercontent.com. Revisá que no hayas pegado otra clave.',
    )
  }
  return id
}

export function rememberClientId(clientId: string): void {
  try {
    sessionStorage.setItem(CLIENT_ID_KEY, clientId)
  } catch {
    /* ignore */
  }
}

/**
 * Fallback sin popup: redirect OAuth implícito (token en el hash).
 * Requiere las mismas URLs en «URI de redirección autorizados».
 */
export function startGoogleRedirect(clientId: string): void {
  const id = validateClientId(clientId)
  rememberClientId(id)
  const redirectUri = `${currentOrigin()}/`
  const params = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: SCOPE,
    include_granted_scopes: 'true',
    prompt: 'consent',
    state: REDIRECT_STATE,
  })
  const url = `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  oauthLog('Fallback redirect (sin popup)', { redirectUri, url })
  window.location.assign(url)
}

/** Si volvimos de Google con #access_token=…, guardarlo y limpiar el hash. */
export function consumeRedirectToken(): string | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return null

  const params = new URLSearchParams(hash)
  const state = params.get('state')
  const error = params.get('error')
  const token = params.get('access_token')

  if (state && state !== REDIRECT_STATE && !token && !error) return null

  oauthLog('Hash de redirect detectado', {
    hasToken: Boolean(token),
    error,
    state,
  })

  // Limpiar hash de la barra de direcciones
  const clean = `${window.location.pathname}${window.location.search}`
  window.history.replaceState({}, document.title, clean)

  if (error) {
    throw new Error(
      `Google rechazó el login (${error}). Revisá: Testing + usuario de prueba, tipo Aplicación web, Calendar API habilitada, y URI de redirección ${currentOrigin()}/`,
    )
  }
  if (!token) return null

  storeToken(token)
  oauthLog('Token OK vía redirect (post-callback nuestra app)')
  return token
}

export function loadGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisPromise) return gisPromise

  oauthLog('Cargando GIS script…', GIS_SRC)
  gisPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SRC}"]`,
    )
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () =>
        reject(new Error('No se pudo cargar Google Identity')),
      )
      if (window.google?.accounts?.oauth2) resolve()
      return
    }
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.onload = () => {
      oauthLog('GIS script cargado')
      resolve()
    }
    script.onerror = () => {
      gisPromise = null
      reject(new Error('No se pudo cargar Google Identity (red / bloqueo)'))
    }
    document.head.appendChild(script)
  })

  return gisPromise
}

export function readStoredToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function storeToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

function troubleshootingHint(): string {
  return (
    'Checklist: (1) Testing → tu Gmail como usuario de prueba; ' +
    '(2) Cliente tipo Aplicación web; (3) Calendar API habilitada; ' +
    '(4) Permití popups / third-party sign-in en Chrome; ' +
    '(5) Client ID termina en .apps.googleusercontent.com; ' +
    '(6) Probá «Conectar sin popup».'
  )
}

export async function connectGoogle(clientId: string): Promise<string> {
  const id = validateClientId(clientId)
  rememberClientId(id)

  const origin = currentOrigin()
  oauthLog('Iniciando conexión POPUP', {
    origin,
    clientIdTail: id.slice(-18),
    href: typeof window !== 'undefined' ? window.location.href : '',
    note: 'Si el hang es en accounts.google.com = popup Google; si ves logs UI sin callback = nuestra promise esperando',
  })

  await loadGis()
  if (!window.google?.accounts?.oauth2) {
    throw new Error('Google Identity no está disponible')
  }

  return new Promise((resolve, reject) => {
    let settled = false

    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      fn()
    }

    const timer = window.setTimeout(() => {
      oauthWarn(
        'Timeout 45s: el popup NO devolvió callback → hang está en Google/popup (o FedCM), no en fetch de Calendar',
        { origin },
      )
      finish(() =>
        reject(
          new Error(
            `El popup de Google no respondió (¿sigue en «Verificando identidad»?). ` +
              `Cerrá ese popup y usá «Conectar sin popup». ${troubleshootingHint()}`,
          ),
        ),
      )
    }, CONNECT_TIMEOUT_MS)

    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: SCOPE,
      callback: (response) => {
        oauthLog('Callback del token client (YA volvió a nuestra app)', {
          hasToken: Boolean(response.access_token),
          error: response.error,
          error_description: response.error_description,
        })
        if (response.error || !response.access_token) {
          const detail =
            response.error_description ||
            response.error ||
            'No se pudo conectar con Google'
          oauthWarn('Error en callback OAuth', response)
          finish(() =>
            reject(new Error(`${detail}. ${troubleshootingHint()}`)),
          )
          return
        }
        oauthLog('Token OK vía popup (post-callback nuestra app)')
        storeToken(response.access_token)
        finish(() => resolve(response.access_token!))
      },
      error_callback: (err) => {
        oauthWarn('error_callback GIS (falló el popup / FedCM)', err)
        const msg = err.message || err.type || 'Conexión cancelada o bloqueada'
        finish(() =>
          reject(
            new Error(
              `${msg}. Si Chrome bloquea third-party sign-in: chrome://settings/content/federatedIdentityApi. ${troubleshootingHint()}`,
            ),
          ),
        )
      },
    })

    // IMPORTANTE: prompt '' puede colgar FedCM en «Verificando identidad».
    // Pedimos flujo interactivo explícito.
    oauthLog('Abriendo popup requestAccessToken(prompt: consent)…')
    try {
      client.requestAccessToken({ prompt: 'consent' })
    } catch (err) {
      oauthWarn('Excepción al abrir popup', err)
      finish(() =>
        reject(
          new Error(
            `No se pudo abrir el popup de Google. Probá «Conectar sin popup». ${troubleshootingHint()}`,
          ),
        ),
      )
    }
  })
}

export function disconnectGoogle(): void {
  const token = readStoredToken()
  storeToken(null)
  if (token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(token)
  }
  oauthLog('Desconectado / token revocado localmente')
}

function toDatePart(isoOrDate: string): string {
  return isoOrDate.slice(0, 10)
}

function localDateFromDateTime(dateTime: string): string {
  const d = new Date(dateTime)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function timeFromDateTime(dateTime: string): string {
  const d = new Date(dateTime)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
}

/** Inclusive month range in UTC-ish calendar bounds for the API */
export function monthTimeRange(
  year: number,
  month: number,
): { timeMin: string; timeMax: string } {
  const start = new Date(year, month, 1)
  const end = new Date(year, month + 1, 1)
  return {
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
  }
}

export async function fetchGoogleEvents(
  accessToken: string,
  year: number,
  month: number,
  calendarId = 'primary',
): Promise<GoogleCalEvent[]> {
  const { timeMin, timeMax } = monthTimeRange(year, month)
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  })

  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params}`
  console.info('[Google Calendar] GET events', {
    calendarId,
    timeMin,
    timeMax,
  })

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (res.status === 401) {
    storeToken(null)
    console.error('[Google Calendar] 401 unauthorized')
    throw new Error('Sesión de Google expirada. Volvé a conectar.')
  }

  if (!res.ok) {
    let detail = ''
    try {
      const body = (await res.json()) as {
        error?: { message?: string; status?: string; errors?: Array<{ reason?: string }> }
      }
      detail = body.error?.message || body.error?.status || ''
      const reason = body.error?.errors?.[0]?.reason
      console.error('[Google Calendar] API error', {
        status: res.status,
        detail,
        reason,
        body,
      })
      if (
        res.status === 403 &&
        (reason === 'accessNotConfigured' ||
          detail.toLowerCase().includes('has not been used') ||
          detail.toLowerCase().includes('disabled') ||
          detail.toLowerCase().includes('not enabled'))
      ) {
        throw new Error(
          'Calendar API no está habilitada en este proyecto de Google Cloud. API Library → Google Calendar API → Enable.',
        )
      }
      if (res.status === 403) {
        throw new Error(
          `Google Calendar rechazó la lectura (403${detail ? `: ${detail}` : ''}). ¿Calendar API Enabled? ¿Alcance calendar.readonly?`,
        )
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Calendar')) throw err
      if (err instanceof Error && err.message.includes('Google Calendar')) throw err
    }
    throw new Error(
      `No se pudieron leer los eventos de Google (HTTP ${res.status}${detail ? `: ${detail}` : ''}).`,
    )
  }

  const json = (await res.json()) as {
    items?: Array<{
      id?: string
      summary?: string
      start?: { date?: string; dateTime?: string }
      end?: { date?: string; dateTime?: string }
    }>
  }

  const events: GoogleCalEvent[] = []

  for (const item of json.items ?? []) {
    if (!item.id) continue
    const title = item.summary?.trim() || '(Sin título)'
    if (item.start?.date) {
      // All-day: Google end.date is exclusive
      const start = toDatePart(item.start.date)
      const endExclusive = item.end?.date
        ? toDatePart(item.end.date)
        : start
      const cursorDate = new Date(`${start}T12:00:00`)
      const endDate = new Date(`${endExclusive}T12:00:00`)
      while (cursorDate < endDate) {
        const y = cursorDate.getFullYear()
        const m = String(cursorDate.getMonth() + 1).padStart(2, '0')
        const day = String(cursorDate.getDate()).padStart(2, '0')
        const cursor = `${y}-${m}-${day}`
        events.push({
          id: `${item.id}:${cursor}`,
          date: cursor,
          title,
          timeLabel: null,
          startMs: new Date(`${cursor}T00:00:00`).getTime(),
        })
        cursorDate.setDate(cursorDate.getDate() + 1)
      }
    } else if (item.start?.dateTime) {
      const start = new Date(item.start.dateTime)
      events.push({
        id: item.id,
        date: localDateFromDateTime(item.start.dateTime),
        title,
        timeLabel: timeFromDateTime(item.start.dateTime) || null,
        startMs: start.getTime(),
      })
    }
  }

  events.sort(compareGoogleEvents)

  console.info('[Google Calendar] parsed items', {
    raw: json.items?.length ?? 0,
    mapped: events.length,
  })
  return events
}
