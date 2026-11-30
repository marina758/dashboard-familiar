import { useState, type FormEvent } from 'react'
import { newId } from '../storage'
import type { TodoItem } from '../types'
import { PanelFrame, type ViewMode } from './PanelFrame'

type Props = {
  items: TodoItem[]
  onChange: (items: TodoItem[]) => void
  mode: ViewMode
  onOpen: () => void
  onClose: () => void
}

const COMPACT_LIMIT = 4

export function TodoList({ items, onChange, mode, onOpen, onClose }: Props) {
  const [text, setText] = useState('')
  const compact = mode === 'compact'

  function handleAdd(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value) return
    onChange([
      {
        id: newId(),
        text: value,
        done: false,
        createdAt: new Date().toISOString(),
      },
      ...items,
    ])
    setText('')
  }

  function toggle(id: string) {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, done: !item.done } : item,
      ),
    )
  }

  function remove(id: string) {
    onChange(items.filter((item) => item.id !== id))
  }

  const openCount = items.filter((i) => !i.done).length
  const visible = compact ? items.slice(0, COMPACT_LIMIT) : items
  const hidden = compact ? Math.max(0, items.length - COMPACT_LIMIT) : 0

  return (
    <PanelFrame
      id="pendientes-title"
      title="Pendientes"
      className="panel-todos"
      mode={mode}
      onOpen={onOpen}
      onClose={onClose}
      meta={
        openCount === 0
          ? 'Al día'
          : `${openCount} abierto${openCount === 1 ? '' : 's'}`
      }
    >
      <form className="add-row" onSubmit={handleAdd}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nueva tarea…"
          aria-label="Nueva tarea pendiente"
          autoComplete="off"
        />
        <button type="submit" className="btn-primary" aria-label="Agregar">
          +
        </button>
      </form>

      <ul className={`check-list${compact ? ' is-compact-list' : ''}`}>
        {items.length === 0 && (
          <li className="empty-hint">Sin pendientes por ahora.</li>
        )}
        {visible.map((item) => (
          <li key={item.id} className={item.done ? 'is-done' : ''}>
            <button
              type="button"
              className="check-toggle"
              onClick={() => toggle(item.id)}
              aria-pressed={item.done}
              aria-label={
                item.done ? `Reabrir ${item.text}` : `Completar ${item.text}`
              }
            >
              <span className="check-box" aria-hidden="true">
                {item.done ? '✓' : ''}
              </span>
              <span className="check-text">{item.text}</span>
            </button>
            {!compact && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => remove(item.id)}
                aria-label={`Eliminar ${item.text}`}
              >
                ×
              </button>
            )}
          </li>
        ))}
        {hidden > 0 && (
          <li className="empty-hint">+{hidden} más</li>
        )}
      </ul>
    </PanelFrame>
  )
}
