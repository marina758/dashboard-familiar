import {
  type AppData,
  type DayMeals,
  type WeeklyMenu,
  DEFAULT_LOCATION,
  DEFAULT_MENU,
  EMPTY_MEALS,
  WEEK_DAYS,
} from './types'

const STORAGE_KEY = 'fridge-dashboard:v1'

export function createDefaultData(): AppData {
  return {
    version: 1,
    shopping: [],
    todos: [],
    events: [],
    menu: DEFAULT_MENU(),
    weatherLocation: DEFAULT_LOCATION,
    googleClientId: '',
  }
}

function normalizeMenu(menu: Partial<WeeklyMenu> | undefined): WeeklyMenu {
  const base = DEFAULT_MENU()
  if (!menu) return base

  for (const { key } of WEEK_DAYS) {
    const day = menu[key] as Partial<DayMeals> | undefined
    base[key] = {
      ...EMPTY_MEALS(),
      almuerzo: day?.almuerzo ?? '',
      cena: day?.cena ?? '',
      viandaMateo: day?.viandaMateo ?? '',
    }
  }
  return base
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultData()
    const parsed = JSON.parse(raw) as Partial<AppData>
    if (parsed.version !== 1) return createDefaultData()
    return {
      version: 1,
      shopping: Array.isArray(parsed.shopping) ? parsed.shopping : [],
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      menu: normalizeMenu(parsed.menu),
      weatherLocation: parsed.weatherLocation ?? DEFAULT_LOCATION,
      googleClientId:
        typeof parsed.googleClientId === 'string' ? parsed.googleClientId : '',
    }
  } catch {
    return createDefaultData()
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/**
 * Future sync hook: replace loadData/saveData with a shared DB client
 * (e.g. Postgres via Cursor apps-database, or any REST sync). Keep the
 * AppData shape stable so UI components stay unchanged.
 */
export function newId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}
