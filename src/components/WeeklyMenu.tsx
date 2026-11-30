import {
  WEEK_DAYS,
  type MealSlot,
  type WeeklyMenu as Menu,
} from '../types'
import {
  dayHeading,
  todayAndTomorrow,
  weekDayKey,
  type WeekDayKey,
} from '../utils/dates'
import { PanelFrame, type ViewMode } from './PanelFrame'

type Props = {
  menu: Menu
  onChange: (menu: Menu) => void
  mode: ViewMode
  onOpen: () => void
  onClose: () => void
}

export function WeeklyMenu({ menu, onChange, mode, onOpen, onClose }: Props) {
  const compact = mode === 'compact'
  const [today, tomorrow] = todayAndTomorrow()
  const compactKeys: WeekDayKey[] = [
    weekDayKey(today),
    weekDayKey(tomorrow),
  ]
  const days = compact
    ? compactKeys.map((key) => {
        const date = key === weekDayKey(today) ? today : tomorrow
        return { key, full: dayHeading(date) }
      })
    : WEEK_DAYS.map(({ key, full }) => ({ key, full }))

  function update(day: keyof Menu, slot: MealSlot, value: string) {
    onChange({
      ...menu,
      [day]: {
        ...menu[day],
        [slot]: value,
      },
    })
  }

  return (
    <PanelFrame
      id="menu-title"
      title="Menú"
      className="panel-menu"
      mode={mode}
      onOpen={onOpen}
      onClose={onClose}
      meta={compact ? 'Hoy · Mañana' : 'Semana completa'}
    >
      <div className="menu-table" role="table" aria-label="Menú">
        <div className="menu-row menu-head" role="row">
          <div role="columnheader" className="menu-day-col">
            Día
          </div>
          <div role="columnheader">Almuerzo</div>
          <div role="columnheader">Cena</div>
          <div role="columnheader">Vianda Mateo</div>
        </div>
        {days.map(({ key, full }) => (
          <div key={`${String(key)}-${full}`} className="menu-row" role="row">
            <div className="menu-day-col" role="rowheader">
              {full}
            </div>
            <label className="menu-field">
              <span className="sr-only">Almuerzo {full}</span>
              <input
                type="text"
                value={menu[key].almuerzo ?? ''}
                onChange={(e) => update(key, 'almuerzo', e.target.value)}
                placeholder="—"
              />
            </label>
            <label className="menu-field">
              <span className="sr-only">Cena {full}</span>
              <input
                type="text"
                value={menu[key].cena ?? ''}
                onChange={(e) => update(key, 'cena', e.target.value)}
                placeholder="—"
              />
            </label>
            <label className="menu-field">
              <span className="sr-only">Vianda Mateo {full}</span>
              <input
                type="text"
                value={menu[key].viandaMateo ?? ''}
                onChange={(e) => update(key, 'viandaMateo', e.target.value)}
                placeholder="—"
              />
            </label>
          </div>
        ))}
      </div>
    </PanelFrame>
  )
}
