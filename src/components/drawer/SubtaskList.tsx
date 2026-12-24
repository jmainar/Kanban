import { useState, type FormEvent } from 'react'
import { Check, ListChecks, Plus, X } from 'lucide-react'
import type { Subtask } from '../../types/kanban'
import { newId } from '../../utils/ids'
import { cn } from '../../utils/cn'

export interface SubtaskListProps {
  subtasks: Subtask[]
  /** Devuelve la lista completa actualizada */
  onChange: (subtasks: Subtask[]) => void
}

/** Lista de subtareas con progreso. Los ids de las nuevas las genera el llamador. */
export function SubtaskList({ subtasks, onChange }: SubtaskListProps) {
  const [draft, setDraft] = useState('')
  const done = subtasks.filter((subtask) => subtask.completed).length
  const total = subtasks.length
  const percent = total === 0 ? 0 : Math.round((done / total) * 100)

  const add = (event: FormEvent) => {
    event.preventDefault()
    const title = draft.trim()
    if (!title) return
    onChange([
      ...subtasks,
      { id: newId('subtask'), title, completed: false },
    ])
    setDraft('')
  }

  return (
    <section aria-label="Subtareas">
      <div className="mb-2 flex items-center gap-2">
        <ListChecks size={14} className="text-neutral-500 dark:text-neutral-400" />
        <h3 className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">Subtareas</h3>
        {total > 0 && (
          <span className="ml-auto text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
            {done}/{total}
          </span>
        )}
      </div>

      {total > 0 && (
        <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso de subtareas">
          <div
            className={cn('h-full rounded-full transition-[width] duration-200', done === total ? 'bg-green-500' : 'bg-indigo-500')}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}

      <ul className="flex flex-col gap-0.5">
        {subtasks.map((subtask) => (
          <li key={subtask.id} className="group/subtask flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={subtask.completed}
                aria-label={`Subtarea ${subtask.title}`}
                onChange={(event) =>
                  onChange(
                    subtasks.map((item) => (item.id === subtask.id ? { ...item, completed: event.target.checked } : item)),
                  )
                }
                className="h-4 w-4 shrink-0 cursor-pointer accent-indigo-500"
              />
              <span
                className={cn(
                  'text-sm break-words text-neutral-800 dark:text-neutral-100',
                  subtask.completed && 'text-neutral-400 line-through dark:text-neutral-500',
                )}
              >
                {subtask.title}
              </span>
            </label>
            <button
              type="button"
              aria-label={`Eliminar subtarea ${subtask.title}`}
              onClick={() => onChange(subtasks.filter((item) => item.id !== subtask.id))}
              className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded text-neutral-400 opacity-0 transition-opacity group-hover/subtask:opacity-100 hover:bg-neutral-200 hover:text-red-600 focus-visible:opacity-100 dark:hover:bg-neutral-700"
            >
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="mt-1 flex items-center gap-2">
        <button type="submit" aria-label="Añadir subtarea" className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200">
          <Plus size={16} />
        </button>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Añadir subtarea…"
          aria-label="Título de la nueva subtarea"
          className="h-8 flex-1 bg-transparent text-sm text-neutral-800 outline-none placeholder:text-neutral-400 dark:text-neutral-100"
        />
        {draft.trim() && (
          <span className="flex items-center gap-1 text-xs text-neutral-400">
            <Check size={12} /> Enter
          </span>
        )}
      </form>
    </section>
  )
}
