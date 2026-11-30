import { useState, type FormEvent } from 'react'
import { newId } from '../storage'
import type { ShoppingItem } from '../types'
import { PanelFrame, type ViewMode } from './PanelFrame'

type Props = {
  items: ShoppingItem[]
  onChange: (items: ShoppingItem[]) => void
  mode: ViewMode
  onOpen: () => void
  onClose: () => void
}

const COMPACT_LIMIT = 4

export function ShoppingList({
  items,
  onChange,
  mode,
  onOpen,
  onClose,
}: Props) {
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
        checked: false,
        createdAt: new Date().toISOString(),
      },
      ...items,
    ])
    setText('')
  }

  function toggle(id: string) {
    onChange(
      items.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item,
      ),
    )
  }

  function remove(id: string) {
    onChange(items.filter((item) => item.id !== id))
  }

  const pending = items.filter((i) => !i.checked).length
  const visible = compact ? items.slice(0, COMPACT_LIMIT) : items
  const hidden = compact ? Math.max(0, items.length - COMPACT_LIMIT) : 0

  return (
    <PanelFrame
      id="compras-title"
      title="Compras"
      className="panel-shopping"
      mode={mode}
      onOpen={onOpen}
      onClose={onClose}
      meta={
        pending === 0
          ? 'Vacía'
          : `${pending} pendiente${pending === 1 ? '' : 's'}`
      }
    >
      <form className="add-row" onSubmit={handleAdd}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Agregar ítem…"
          aria-label="Nuevo ítem de compra"
          autoComplete="off"
        />
        <button type="submit" className="btn-primary" aria-label="Agregar">
          +
        </button>
      </form>

      <ul className={`check-list${compact ? ' is-compact-list' : ''}`}>
        {items.length === 0 && (
          <li className="empty-hint">Nada por comprar todavía.</li>
        )}
        {visible.map((item) => (
          <li key={item.id} className={item.checked ? 'is-done' : ''}>
            <button
              type="button"
              className="check-toggle"
              onClick={() => toggle(item.id)}
              aria-pressed={item.checked}
              aria-label={
                item.checked
                  ? `Desmarcar ${item.text}`
                  : `Marcar ${item.text}`
              }
            >
              <span className="check-box" aria-hidden="true">
                {item.checked ? '✓' : ''}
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
