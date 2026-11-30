const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
]

const WEEKDAYS_SHORT = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatLongDate(d: Date): string {
  const weekday = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
  ][d.getDay()]
  return `${weekday} ${d.getDate()} de ${MONTHS_ES[d.getMonth()]}`
}

export function formatMonthYear(year: number, month: number): string {
  return `${MONTHS_ES[month]} ${year}`
}

export function weekdayLabels(): string[] {
  return WEEKDAYS_SHORT
}

/** Monday-first calendar grid cells for a month */
export function monthGrid(year: number, month: number): Array<Date | null> {
  const first = new Date(year, month, 1)
  // Convert Sunday=0 to Monday-first offset
  const startOffset = (first.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: Array<Date | null> = []

  for (let i = 0; i < startOffset; i++) cells.push(null)
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day))
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function formatShortDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00`)
  return WEEKDAYS_SHORT[(d.getDay() + 6) % 7]
}

const DAY_KEYS = [
  'dom',
  'lun',
  'mar',
  'mie',
  'jue',
  'vie',
  'sab',
] as const

export type WeekDayKey = (typeof DAY_KEYS)[number]

export function addDays(d: Date, days: number): Date {
  const next = new Date(d)
  next.setDate(next.getDate() + days)
  return next
}

export function weekDayKey(d: Date): WeekDayKey {
  return DAY_KEYS[d.getDay()]
}

export function dayHeading(d: Date, today: Date = new Date()): string {
  const iso = toISODate(d)
  const todayIso = toISODate(today)
  const tomorrowIso = toISODate(addDays(today, 1))
  const weekday = [
    'Domingo',
    'Lunes',
    'Martes',
    'Miércoles',
    'Jueves',
    'Viernes',
    'Sábado',
  ][d.getDay()]
  if (iso === todayIso) return `Hoy · ${weekday}`
  if (iso === tomorrowIso) return `Mañana · ${weekday}`
  return weekday
}

export function todayAndTomorrow(base: Date = new Date()): [Date, Date] {
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  return [today, addDays(today, 1)]
}
