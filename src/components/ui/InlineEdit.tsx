import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface InlineEditProps {
  value: string
  onSave: (value: string) => void
  children: ReactNode
  className?: string
  inputClassName?: string
  ariaLabel: string
  /** Permite editar con un doble clic en lugar de uno solo */
  doubleClick?: boolean
  /** Avisa de cuándo empieza y termina la edición (p. ej. para desactivar el arrastre) */
  onEditingChange?: (editing: boolean) => void
  /** Al incrementarse, abre la edición desde fuera */
  editSignal?: number
}

/** Texto que se convierte en un campo y se guarda con Enter o al perder el foco. */
export function InlineEdit({
  value,
  onSave,
  children,
  className,
  inputClassName,
  ariaLabel,
  doubleClick = false,
  onEditingChange,
  editSignal = 0,
}: InlineEditProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    onEditingChange?.(editing)
  }, [editing, onEditingChange])

  useEffect(() => {
    if (editSignal > 0) setEditing(true)
  }, [editSignal])

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus()
      inputRef.current?.select()
    }
  }, [editing])

  const start = () => {
    setDraft(value)
    setEditing(true)
  }

  const finish = (save: boolean) => {
    if (save) {
      const next = draft.trim()
      if (next && next !== value) onSave(next)
    }
    setEditing(false)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        aria-label={ariaLabel}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') finish(true)
          if (event.key === 'Escape') {
            event.stopPropagation()
            finish(false)
          }
        }}
        className={cn(
          'w-full min-w-0 rounded-md border border-indigo-500 bg-white px-1.5 py-0.5 text-sm text-neutral-900 outline-none ring-2 ring-indigo-500/30 dark:bg-neutral-900 dark:text-white',
          inputClassName,
        )}
      />
    )
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Editar ${ariaLabel}`}
      title={doubleClick ? 'Doble clic para editar' : 'Clic para editar'}
      onClick={() => !doubleClick && start()}
      onDoubleClick={() => doubleClick && start()}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.stopPropagation()
          start()
        }
      }}
      className={cn('min-w-0 cursor-text rounded-md outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50', className)}
    >
      {children}
    </div>
  )
}
