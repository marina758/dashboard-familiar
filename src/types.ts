export type ShoppingItem = {
  id: string
  text: string
  checked: boolean
  createdAt: string
}

export type TodoItem = {
  id: string
  text: string
  done: boolean
  createdAt: string
}

export type CalendarEvent = {
  id: string
  date: string // YYYY-MM-DD
  title: string
  createdAt: string
}

export type MealSlot = 'almuerzo' | 'cena' | 'viandaMateo'

export type DayMeals = {
  almuerzo: string
  cena: string
  viandaMateo: string
}

export type WeeklyMenu = Record<
  'lun' | 'mar' | 'mie' | 'jue' | 'vie' | 'sab' | 'dom',
  DayMeals
>

export type WeatherLocation = {
  name: string
  latitude: number
  longitude: number
  timezone: string
}

export type AppData = {
  version: 1
  shopping: ShoppingItem[]
  todos: TodoItem[]
  events: CalendarEvent[]
  menu: WeeklyMenu
  weatherLocation: WeatherLocation
  /** OAuth Web Client ID (público). Vacío = Google desconectado / sin configurar. */
  googleClientId: string
}

export const WEEK_DAYS = [
  { key: 'lun' as const, label: 'Lun', full: 'Lunes' },
  { key: 'mar' as const, label: 'Mar', full: 'Martes' },
  { key: 'mie' as const, label: 'Mié', full: 'Miércoles' },
  { key: 'jue' as const, label: 'Jue', full: 'Jueves' },
  { key: 'vie' as const, label: 'Vie', full: 'Viernes' },
  { key: 'sab' as const, label: 'Sáb', full: 'Sábado' },
  { key: 'dom' as const, label: 'Dom', full: 'Domingo' },
]

export const EMPTY_MEALS = (): DayMeals => ({
  almuerzo: '',
  cena: '',
  viandaMateo: '',
})

export const DEFAULT_MENU = (): WeeklyMenu => ({
  lun: EMPTY_MEALS(),
  mar: EMPTY_MEALS(),
  mie: EMPTY_MEALS(),
  jue: EMPTY_MEALS(),
  vie: EMPTY_MEALS(),
  sab: EMPTY_MEALS(),
  dom: EMPTY_MEALS(),
})

export const DEFAULT_LOCATION: WeatherLocation = {
  name: 'Buenos Aires',
  latitude: -34.6037,
  longitude: -58.3816,
  timezone: 'America/Buenos_Aires',
}

export const PRESET_LOCATIONS: WeatherLocation[] = [
  DEFAULT_LOCATION,
  {
    name: 'Córdoba',
    latitude: -31.4201,
    longitude: -64.1888,
    timezone: 'America/Argentina/Cordoba',
  },
  {
    name: 'Rosario',
    latitude: -32.9442,
    longitude: -60.6505,
    timezone: 'America/Argentina/Buenos_Aires',
  },
  {
    name: 'Mendoza',
    latitude: -32.8895,
    longitude: -68.8458,
    timezone: 'America/Argentina/Mendoza',
  },
  {
    name: 'La Plata',
    latitude: -34.9215,
    longitude: -57.9545,
    timezone: 'America/Argentina/Buenos_Aires',
  },
]
