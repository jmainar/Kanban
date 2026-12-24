import type { ReactNode } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import type { DueFilter, SubtaskFilter } from '../../types/kanban'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { activeFiltersCount, DUE_FILTER_LABELS, PRIORITY_LABELS, PRIORITY_ORDER, SUBTASK_FILTER_LABELS } from '../../utils/filters'
import { PRIORITY_STYLES, palette } from '../../utils/colors'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { Popover } from '../ui/Dropdown'

function ToggleChip({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors',
        selected
          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
          : 'border-neutral-200 text-neutral-600 hover:border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** Filtros por etiqueta, prioridad, vencimiento y subtareas. */
export function FilterPopover() {
  const board = useKanbanStore(selectActiveBoard)
  const filters = useKanbanStore((state) => state.filters)
  const setFilters = useKanbanStore((state) => state.setFilters)
  const resetFilters = useKanbanStore((state) => state.resetFilters)
  const count = activeFiltersCount(filters)

  const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value])

  return (
    <Popover
      align="end"
      className="w-72"
      trigger={(props) => (
        <Button variant="secondary" size="sm" {...props} aria-label={`Filtros${count ? `, ${count} ${count === 1 ? 'activo' : 'activos'}` : ''}`}>
          <SlidersHorizontal size={14} />
          <span className="hidden sm:inline">Filtros</span>
          {count > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[11px] font-semibold text-white">
              {count}
            </span>
          )}
        </Button>
      )}
    >
      {() => (
        <div className="flex flex-col gap-4 p-2">
          <div>
            <p className="mb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">Etiquetas</p>
            <div className="flex flex-wrap gap-1.5">
              {board && board.tags.length === 0 && (
                <span className="text-xs text-neutral-400 dark:text-neutral-500">El tablero no tiene etiquetas</span>
              )}
              {board?.tags.map((tag) => (
                <ToggleChip
                  key={tag.id}
                  selected={filters.tagIds.includes(tag.id)}
                  onClick={() => setFilters({ tagIds: toggle(filters.tagIds, tag.id) })}
                >
                  <span className={cn('h-2 w-2 rounded-full', palette(tag.color).dot)} />
                  {tag.name}
                </ToggleChip>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">Prioridad</p>
            <div className="flex flex-wrap gap-1.5">
              {PRIORITY_ORDER.map((priority) => (
                <ToggleChip
                  key={priority}
                  selected={filters.priorities.includes(priority)}
                  onClick={() => setFilters({ priorities: toggle(filters.priorities, priority) })}
                >
                  <span className={cn('h-2 w-2 rounded-full', PRIORITY_STYLES[priority].bar)} />
                  {PRIORITY_LABELS[priority]}
                </ToggleChip>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">Vencimiento</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(DUE_FILTER_LABELS) as DueFilter[]).map((due) => (
                <ToggleChip key={due} selected={filters.due === due} onClick={() => setFilters({ due })}>
                  {DUE_FILTER_LABELS[due]}
                </ToggleChip>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">Subtareas</p>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SUBTASK_FILTER_LABELS) as SubtaskFilter[]).map((subtasks) => (
                <ToggleChip
                  key={subtasks}
                  selected={filters.subtasks === subtasks}
                  onClick={() => setFilters({ subtasks })}
                >
                  {SUBTASK_FILTER_LABELS[subtasks]}
                </ToggleChip>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-neutral-200 pt-2 dark:border-neutral-800">
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {count === 0 ? 'Sin filtros activos' : `${count} ${count === 1 ? 'filtro activo' : 'filtros activos'}`}
            </span>
            <Button variant="ghost" size="sm" disabled={count === 0} onClick={() => resetFilters()}>
              Limpiar
            </Button>
          </div>
        </div>
      )}
    </Popover>
  )
}
