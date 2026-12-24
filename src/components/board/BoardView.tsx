import { useState } from 'react'
import { LayoutList, Plus, SearchX } from 'lucide-react'
import { useKanbanStore, selectActiveBoard } from '../../store/useKanbanStore'
import { useDragAndDrop } from '../../hooks/useDragAndDrop'
import { activeFiltersCount, isActiveCard, matchesFilters } from '../../utils/filters'
import { orderByCards } from '../../utils/ordering'
import { Button } from '../ui/Button'
import { ColumnView, ColumnInsertLine } from './Column'

export function BoardView() {
  const board = useKanbanStore(selectActiveBoard)
  const search = useKanbanStore((state) => state.search)
  const filters = useKanbanStore((state) => state.filters)
  const resetFilters = useKanbanStore((state) => state.resetFilters)
  const setSearch = useKanbanStore((state) => state.setSearch)
  const addColumn = useKanbanStore((state) => state.addColumn)
  const dnd = useDragAndDrop(board?.id ?? '')
  const [addingColumn, setAddingColumn] = useState(false)
  const [newColumnTitle, setNewColumnTitle] = useState('')

  if (!board) return null

  const filtering = search.trim() !== '' || activeFiltersCount(filters) > 0
  const columns = [...board.columns].sort((a, b) => a.order - b.order)
  const visible = board.cards.filter(
    (card) => isActiveCard(card) && matchesFilters(card, filters, { search, tags: board.tags }),
  )
  const isDraggingColumn = dnd.dragging?.type === 'column'
  const draggingColumnCount = isDraggingColumn ? columns.length : 0

  return (
    <div className="relative h-full overflow-x-auto overflow-y-hidden">
      <div className="flex h-full w-max min-w-full items-stretch gap-4 p-4">
        {columns.map((column, index) => {
          const cards = orderByCards(visible.filter((card) => card.columnId === column.id))
          const activeCount = board.cards.filter((card) => card.columnId === column.id && isActiveCard(card)).length
          return (
            <ColumnView
              key={column.id}
              board={board}
              column={column}
              index={index}
              cards={cards}
              activeCount={activeCount}
              dnd={dnd}
            />
          )
        })}

        {isDraggingColumn && dnd.columnInsertIndex === draggingColumnCount && (
          <div className="relative w-0 shrink-0">
            <ColumnInsertLine side="right" />
          </div>
        )}

        <div className="flex w-72 shrink-0 flex-col items-start self-start pt-0.5">
          {addingColumn ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!newColumnTitle.trim()) return
                addColumn(board.id, newColumnTitle)
                setNewColumnTitle('')
              }}
              className="w-full rounded-xl bg-neutral-100/80 p-2 dark:bg-neutral-900/70"
            >
              <input
                autoFocus
                aria-label="Título de la nueva columna"
                value={newColumnTitle}
                placeholder="Título de la columna"
                onChange={(event) => setNewColumnTitle(event.target.value)}
                onBlur={() => {
                  if (!newColumnTitle.trim()) setAddingColumn(false)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    setNewColumnTitle('')
                    setAddingColumn(false)
                  }
                }}
                className="h-8 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white"
              />
              <div className="mt-2 flex gap-2">
                <Button type="submit" variant="primary" size="sm" disabled={!newColumnTitle.trim()}>
                  Crear columna
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setNewColumnTitle('')
                    setAddingColumn(false)
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingColumn(true)}
              className="flex w-full cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 py-2 text-sm text-neutral-500 hover:border-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 dark:border-neutral-700 dark:text-neutral-400 dark:hover:border-neutral-600 dark:hover:bg-neutral-900 dark:hover:text-neutral-100"
            >
              <Plus size={16} />
              Nueva columna
            </button>
          )}
        </div>
      </div>

      {filtering && visible.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
          <div className="pointer-events-auto flex max-w-md flex-col items-center gap-3 rounded-xl border border-neutral-200 bg-white/95 p-6 text-center shadow-lg backdrop-blur dark:border-neutral-700 dark:bg-neutral-900/95">
            <SearchX size={28} className="text-neutral-400" />
            <div>
              <p className="text-sm font-medium text-neutral-800 dark:text-neutral-100">No hay tarjetas que coincidan</p>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                Prueba con otra búsqueda o quita algunos filtros.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() => {
                  resetFilters()
                  setSearch('')
                }}
              >
                Limpiar búsqueda y filtros
              </Button>
              <Button size="sm" variant="primary" onClick={() => useKanbanStore.getState().setView('list')}>
                <LayoutList size={14} />
                Ver en lista
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
