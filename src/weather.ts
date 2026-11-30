import type { WeatherLocation } from './types'

export type WeatherDay = {
  date: string
  weatherCode: number
  tempMax: number
  tempMin: number
}

export type WeatherSnapshot = {
  temperature: number
  weatherCode: number
  humidity: number
  windSpeed: number
  daily: WeatherDay[]
  fetchedAt: string
}

const WMO_LABELS: Record<number, string> = {
  0: 'Despejado',
  1: 'Mayormente despejado',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Niebla',
  48: 'Niebla helada',
  51: 'Llovizna leve',
  53: 'Llovizna',
  55: 'Llovizna intensa',
  61: 'Lluvia leve',
  63: 'Lluvia',
  65: 'Lluvia intensa',
  71: 'Nieve leve',
  73: 'Nieve',
  75: 'Nieve intensa',
  80: 'Chubascos leves',
  81: 'Chubascos',
  82: 'Chubascos fuertes',
  95: 'Tormenta',
  96: 'Tormenta con granizo',
  99: 'Tormenta fuerte',
}

export function weatherLabel(code: number): string {
  return WMO_LABELS[code] ?? 'Variable'
}

export function weatherEmoji(code: number): string {
  if (code === 0 || code === 1) return '☀️'
  if (code === 2) return '⛅'
  if (code === 3) return '☁️'
  if (code === 45 || code === 48) return '🌫️'
  if (code >= 51 && code <= 67) return '🌧️'
  if (code >= 71 && code <= 77) return '🌨️'
  if (code >= 80 && code <= 82) return '🌦️'
  if (code >= 95) return '⛈️'
  return '🌡️'
}

export async function fetchWeather(
  location: WeatherLocation,
): Promise<WeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: location.timezone,
    forecast_days: '4',
  })

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
  if (!res.ok) throw new Error('No se pudo obtener el clima')

  const json = (await res.json()) as {
    current: {
      temperature_2m: number
      relative_humidity_2m: number
      weather_code: number
      wind_speed_10m: number
    }
    daily: {
      time: string[]
      weather_code: number[]
      temperature_2m_max: number[]
      temperature_2m_min: number[]
    }
  }

  return {
    temperature: Math.round(json.current.temperature_2m),
    weatherCode: json.current.weather_code,
    humidity: json.current.relative_humidity_2m,
    windSpeed: Math.round(json.current.wind_speed_10m),
    daily: json.daily.time.map((date, i) => ({
      date,
      weatherCode: json.daily.weather_code[i],
      tempMax: Math.round(json.daily.temperature_2m_max[i]),
      tempMin: Math.round(json.daily.temperature_2m_min[i]),
    })),
    fetchedAt: new Date().toISOString(),
  }
}

export async function searchLocations(
  query: string,
): Promise<WeatherLocation[]> {
  const q = query.trim()
  if (q.length < 2) return []

  const params = new URLSearchParams({
    name: q,
    count: '6',
    language: 'es',
    format: 'json',
  })

  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`)
  if (!res.ok) throw new Error('No se pudo buscar la ubicación')

  const json = (await res.json()) as {
    results?: Array<{
      name: string
      latitude: number
      longitude: number
      timezone?: string
      admin1?: string
      country?: string
    }>
  }

  return (json.results ?? []).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    latitude: r.latitude,
    longitude: r.longitude,
    timezone: r.timezone ?? 'America/Buenos_Aires',
  }))
}
