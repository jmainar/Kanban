import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox, SearchX } from 'lucide-react'
import type { ListSort, ListSortKey, Priority } from '../../types/kanban'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { activeFiltersCount, isActiveCard, matchesFilters, sortCards, subtaskProgress } from '../../utils/filters'
import { PRIORITY_OPTIONS, PRIORITY_STYLES } from '../../utils/colors'
import { cn } from '../../utils/cn'
import { Select } from '../ui/Input'
import { Button } from '../ui/Button'
import { DueChip, TagChip } from '../ui/chips'

interface Header {
  id: string
  label: string
  className: string
  /** Columnas ordenables; `undefined` para las que no se pueden ordenar */
  sortKey?: ListSortKey
}

const HEADERS: Header[] = [
  { id: 'title', label: 'Título', className: 'w-[34%]', sortKey: 'title' },
  { id: 'column', label: 'Columna', className: 'w-[15%]', sortKey: 'column' },
  { id: 'priority', label: 'Prioridad', className: 'w-[12%]', sortKey: 'priority' },
  { id: 'tags', label: 'Etiquetas', className: 'w-[17%]' },
  { id: 'dueDate', label: 'Fecha límite', className: 'w-[11%]', sortKey: 'dueDate' },
  { id: 'progress', label: 'Subtareas', className: 'w-[11%]', sortKey: 'progress' },
]

export function ListView() {
  const board = useKanbanStore(selectActiveBoard)
  const search = useKanbanStore((state) => state.search)
  const filters = useKanbanStore((state) => state.filters)
  const updateCard = useKanbanStore((state) => state.updateCard)
  const moveCard = useKanbanStore((state) => state.moveCard)
  const openCard = useKanbanStore((state) => state.openCard)
  const resetFilters = useKanbanStore((state) => state.resetFilters)
  const setSearch = useKanbanStore((state) => state.setSearch)
  const [sort, setSort] = useState<ListSort>({ key: 'column', direction: 'asc' })

  if (!board) return null

  const filtering = search.trim() !== '' || activeFiltersCount(filters) > 0
  const rows = sortCards(
    board.cards.filter((card) => isActiveCard(card) && matchesFilters(card, filters, { search, tags: board.tags })),
    sort,
    board.columns,
  )
  const columns = [...board.columns].sort((a, b) => a.order - b.order)

  const toggleSort = (key: ListSortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    )

  if (rows.length === 0) {
    return (
      <div className="p-4 pt-10">
        <div className="mx-auto flex max-w-md flex-col items-center gap-2 rounded-xl border border-dashed border-neutral-300 p-10 text-center dark:border-neutral-700">
          {filtering ? <SearchX size={28} className="text-neutral-400" /> : <Inbox size={28} className="text-neutral-400" />}
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">
            {filtering ? 'No hay tarjetas que coincidan' : 'Este tablero todavía no tiene tarjetas'}
          </p>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {filtering
              ? 'Prueba con otra búsqueda o quita algunos filtros.'
              : 'Cambia a la vista Tablero para añadir la primera tarjeta.'}
          </p>
          {filtering && (
            <Button
              size="sm"
              onClick={() => {
                resetFilters()
                setSearch('')
              }}
            >
              Limpiar búsqueda y filtros
            </Button>
          )}
        </div>
      </div>
    )
  }

  /** Los selectores de edición rápida no deben abrir la tarjeta al usarse. */
  const stop = (event: { stopPropagation: () => void }) => event.stopPropagation()

  return (
    <div className="h-full overflow-auto p-4">
      <table className="w-full min-w-[820px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {HEADERS.map((header) => {
              const active = header.sortKey !== undefined && sort.key === header.sortKey
              const ariaSort = active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'
              return (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={ariaSort}
                  className={cn(
                    'sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-left text-xs font-medium text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400',
                    header.className,
                  )}
                >
                  {header.sortKey ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(header.sortKey as ListSortKey)}
                      aria-label={`Ordenar por ${header.label}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 hover:text-neutral-800 dark:hover:text-neutral-100"
                    >
                      {header.label}
                      {active ? (
                        sort.direction === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                      ) : (
                        <ArrowUpDown size={13} className="opacity-40" />
                      )}
                    </button>
                  ) : (
                    header.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((card) => {
            const { done, total } = subtaskProgress(card)
            const percent = total === 0 ? 0 : Math.round((done / total) * 100)
            return (
              <tr
                key={card.id}
                onClick={() => openCard(card.id)}
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') openCard(card.id)
                }}
                aria-label={`Abrir tarjeta ${card.title}`}
                className="cursor-pointer outline-none hover:bg-neutral-100/80 focus-visible:bg-indigo-500/5 focus-visible:ring-2 focus-visible:ring-indigo-500/50 focus-visible:ring-inset dark:hover:bg-neutral-800/50"
              >
                <td className="border-b border-neutral-200 py-2 pr-3 pl-3 text-neutral-900 dark:border-neutral-800 dark:text-neutral-100">
                  <div className="flex items-start gap-2">
                    <span className={cn('mt-1 h-3 w-0.5 shrink-0 rounded-full', PRIORITY_STYLES[card.priority].bar)} />
                    <span className="line-clamp-2 font-medium break-words">{card.title}</span>
                  </div>
                </td>

                <td className="border-b border-neutral-200 py-1 pr-2 dark:border-neutral-800" onClick={stop}>
                  <Select
                    bare
                    aria-label={`Columna de ${card.title}`}
                    value={card.columnId}
                    onChange={(event) => moveCard(board.id, card.id, event.target.value, Number.MAX_SAFE_INTEGER)}
                  >
                    {columns.map((column) => (
                      <option key={column.id} value={column.id}>
                        {column.title}
                      </option>
                    ))}
                  </Select>
                </td>

                <td className="border-b border-neutral-200 py-1 pr-2 dark:border-neutral-800" onClick={stop}>
                  <Select
                    bare
                    aria-label={`Prioridad de ${card.title}`}
                    value={card.priority}
                    onChange={(event) => updateCard(board.id, card.id, { priority: event.target.value as Priority })}
                  >
                    {PRIORITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                </td>

                <td className="border-b border-neutral-200 py-1.5 pr-3 dark:border-neutral-800">
                  <div className="flex flex-wrap gap-1">
                    {board.tags
                      .filter((tag) => card.tagIds.includes(tag.id))
                      .map((tag) => (
                        <TagChip key={tag.id} tag={tag} />
                      ))}
                  </div>
                </td>

                <td className="border-b border-neutral-200 py-1.5 pr-3 dark:border-neutral-800">
                  {card.dueDate && <DueChip dueDate={card.dueDate} />}
                </td>

                <td className="border-b border-neutral-200 py-1.5 pr-3 dark:border-neutral-800">
                  {total > 0 && (
                    <div className="flex items-center gap-2">
                      <div
                        role="progressbar"
                        aria-label="Progreso de subtareas"
                        aria-valuenow={percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-1.5 w-16 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700"
                      >
                        <div
                          className={cn('h-full rounded-full', done === total ? 'bg-green-500' : 'bg-indigo-500')}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <span className="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
                        {done}/{total}
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-neutral-500 dark:text-neutral-400">
        {rows.length} {rows.length === 1 ? 'tarjeta' : 'tarjetas'} · haz clic en una fila para abrirla
      </p>
    </div>
  )
}
