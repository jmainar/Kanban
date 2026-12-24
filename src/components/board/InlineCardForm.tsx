import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '../ui/Button'

export interface InlineCardFormProps {
  onCreate: (title: string) => void
  /** Abre el formulario desde fuera (botón «+» de la cabecera de la columna) */
  openSignal?: number
  placeholder?: string
  submitLabel?: string
  triggerLabel?: string
  ariaLabel?: string
}

/**
 * Creación rápida: un botón que muestra un campo. Con Enter se crea la tarjeta
 * y el formulario sigue abierto para añadir otra; con Esc se cierra.
 */
export function InlineCardForm({
  onCreate,
  openSignal = 0,
  placeholder = 'Escribe un título…',
  submitLabel = 'Añadir tarjeta',
  triggerLabel = '+ Añadir tarjeta',
  ariaLabel = 'Título de la nueva tarjeta',
}: InlineCardFormProps) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (openSignal > 0) setOpen(true)
  }, [openSignal])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const submit = () => {
    const value = title.trim()
    if (!value) return
    onCreate(value)
    setTitle('')
    inputRef.current?.focus()
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-sm text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
      >
        <Plus size={16} />
        {triggerLabel}
      </button>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className="flex flex-col gap-2 rounded-lg border border-neutral-300 bg-white p-2 shadow-sm dark:border-neutral-600 dark:bg-neutral-800"
    >
      <input
        ref={inputRef}
        value={title}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={(event) => setTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setTitle('')
            setOpen(false)
          }
        }}
        onBlur={() => {
          if (!title.trim()) setOpen(false)
        }}
        className="h-8 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white"
      />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={!title.trim()}>
          {submitLabel}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setTitle('')
            setOpen(false)
          }}
        >
          Cancelar
        </Button>
      </div>
    </form>
  )
}
