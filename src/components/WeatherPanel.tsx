import { useEffect, useState, type FormEvent } from 'react'
import {
  fetchWeather,
  searchLocations,
  weatherEmoji,
  weatherLabel,
  type WeatherSnapshot,
} from '../weather'
import { PRESET_LOCATIONS, type WeatherLocation } from '../types'
import { formatShortDay } from '../utils/dates'
import { PanelFrame, type ViewMode } from './PanelFrame'

type Props = {
  location: WeatherLocation
  onLocationChange: (location: WeatherLocation) => void
  mode: ViewMode
  onOpen: () => void
  onClose: () => void
}

export function WeatherPanel({
  location,
  onLocationChange,
  mode,
  onOpen,
  onClose,
}: Props) {
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<WeatherLocation[]>([])
  const [searching, setSearching] = useState(false)
  const compact = mode === 'compact'

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    fetchWeather(location)
      .then((data) => {
        if (!cancelled) {
          setWeather(data)
          setLoading(false)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('No se pudo cargar el clima.')
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [location])

  async function handleSearch(e: FormEvent) {
    e.preventDefault()
    setSearching(true)
    try {
      const found = await searchLocations(query)
      setResults(found)
    } catch {
      setResults([])
    } finally {
      setSearching(false)
    }
  }

  function pickLocation(loc: WeatherLocation) {
    onLocationChange(loc)
    setEditing(false)
    setQuery('')
    setResults([])
  }

  const forecast = weather?.daily.slice(1, 4) ?? []
  const place = location.name.split(',')[0]

  return (
    <PanelFrame
      id="clima-title"
      title="Clima"
      className="panel-weather"
      mode={mode}
      onOpen={onOpen}
      onClose={onClose}
      meta={place}
    >
      {!compact && (
        <div className="weather-toolbar">
          <button
            type="button"
            className="btn-text"
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? 'Cerrar ubicación' : 'Cambiar ubicación'}
          </button>
        </div>
      )}

      {!compact && editing && (
        <div className="weather-edit">
          <form className="add-row" onSubmit={handleSearch}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ciudad…"
              aria-label="Buscar ubicación"
              autoComplete="off"
            />
            <button type="submit" className="btn-primary" disabled={searching}>
              Ir
            </button>
          </form>
          <div className="location-presets">
            {PRESET_LOCATIONS.map((loc) => (
              <button
                key={loc.name}
                type="button"
                className="chip"
                onClick={() => pickLocation(loc)}
              >
                {loc.name}
              </button>
            ))}
          </div>
          {results.length > 0 && (
            <ul className="location-results">
              {results.map((loc) => (
                <li key={`${loc.latitude},${loc.longitude}`}>
                  <button type="button" onClick={() => pickLocation(loc)}>
                    {loc.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {loading && <p className="empty-hint weather-status">Cargando…</p>}
      {error && <p className="empty-hint weather-status">{error}</p>}

      {!loading && !error && weather && (
        <div className={`weather-body${compact ? ' is-compact-weather' : ''}`}>
          <div className="weather-now">
            <span className="weather-emoji" aria-hidden="true">
              {weatherEmoji(weather.weatherCode)}
            </span>
            <div>
              <p className="weather-temp">{weather.temperature}°</p>
              <p className="weather-desc">{weatherLabel(weather.weatherCode)}</p>
              {!compact && (
                <p className="weather-meta">
                  Humedad {weather.humidity}% · Viento {weather.windSpeed} km/h
                </p>
              )}
            </div>
          </div>
          {!compact && (
            <ul className="weather-forecast">
              {forecast.map((day) => (
                <li key={day.date}>
                  <span className="fx-day">{formatShortDay(day.date)}</span>
                  <span className="fx-icon" aria-hidden="true">
                    {weatherEmoji(day.weatherCode)}
                  </span>
                  <span className="fx-temps">
                    {day.tempMax}° / {day.tempMin}°
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </PanelFrame>
  )
}
