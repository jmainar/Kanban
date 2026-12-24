import { useState } from 'react'
import { GripVertical, MoreHorizontal, Plus, Trash2, Pencil } from 'lucide-react'
import type { Board, Card, Column } from '../../types/kanban'
import { columnColors } from '../../utils/schemas'
import { COLOR_NAMES, columnAccent } from '../../utils/colors'
import { cn } from '../../utils/cn'
import { getWipStatus } from '../../utils/filters'
import { useKanbanStore } from '../../store/useKanbanStore'
import type { useDragAndDrop } from '../../hooks/useDragAndDrop'
import { Button } from '../ui/Button'
import { InlineEdit } from '../ui/InlineEdit'
import { Input } from '../ui/Input'
import { Popover } from '../ui/Dropdown'
import { CardItem } from './CardItem'
import { InlineCardForm } from './InlineCardForm'

type Dnd = ReturnType<typeof useDragAndDrop>

export interface ColumnProps {
  board: Board
  column: Column
  index: number
  /** Tarjetas visibles (según búsqueda y filtros), en orden */
  cards: Card[]
  /** Total de tarjetas activas en la columna, sin filtrar */
  activeCount: number
  dnd: Dnd
}

/** Línea que marca dónde se soltará una tarjeta. */
function DropLine({ position }: { position: 'top' | 'bottom' }) {
  return (
    <div
      data-drop-line={position}
      aria-hidden
      className={cn(
        'pointer-events-none absolute right-1 left-1 z-10 h-0.5 rounded-full bg-indigo-500',
        position === 'top' ? '-top-[5px]' : '-bottom-[5px]',
      )}
    >
      <span className="absolute -top-[3px] -left-1 h-2 w-2 rounded-full bg-indigo-500" />
    </div>
  )
}

const WIP_STYLES = {
  none: 'bg-neutral-200/80 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400',
  ok: 'bg-neutral-200/80 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
  warning: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  exceeded: 'bg-red-500/20 text-red-700 dark:text-red-300',
}

export function ColumnView({ board, column, index, cards, activeCount, dnd }: ColumnProps) {
  const updateColumn = useKanbanStore((state) => state.updateColumn)
  const addCard = useKanbanStore((state) => state.addCard)
  const openCard = useKanbanStore((state) => state.openCard)
  const openModal = useKanbanStore((state) => state.openModal)
  const [renaming, setRenaming] = useState(false)
  const [renameSignal, setRenameSignal] = useState(0)
  const [addSignal, setAddSignal] = useState(0)
  const [wipDraft, setWipDraft] = useState(column.wipLimit === null ? '' : String(column.wipLimit))

  const { dragging, target, columnInsertIndex, handlers } = dnd
  const cardIds = cards.map((card) => card.id)
  const draggingCard = dragging?.type === 'card' ? dragging : null
  const draggingColumn = dragging?.type === 'column' ? dragging : null

  const isDraggingThisColumn = draggingColumn?.columnId === column.id
  const cardTarget = target?.type === 'card' && target.columnId === column.id ? target : null
  const isForeignDrop = Boolean(cardTarget) && draggingCard?.fromColumnId !== column.id
  const draggedIndex = draggingCard ? cards.findIndex((card) => card.id === draggingCard.cardId) : -1

  const wip = getWipStatus(activeCount, column.wipLimit)

  const saveWip = (raw: string) => {
    setWipDraft(raw)
    if (raw.trim() === '') {
      if (column.wipLimit !== null) updateColumn(board.id, column.id, { wipLimit: null })
      return
    }
    const parsed = Number.parseInt(raw, 10)
    if (Number.isFinite(parsed) && parsed >= 1) updateColumn(board.id, column.id, { wipLimit: parsed })
  }

  const wipLabel = column.wipLimit === null ? `${activeCount}` : `${activeCount} / ${column.wipLimit}`
  const wipTitle =
    wip === 'exceeded'
      ? `Límite WIP superado (${activeCount} de ${column.wipLimit})`
      : wip === 'warning'
        ? `Límite WIP alcanzado (${activeCount} de ${column.wipLimit})`
        : column.wipLimit === null
          ? `${activeCount} tarjetas · sin límite WIP`
          : `${activeCount} de ${column.wipLimit} tarjetas permitidas`

  return (
    <section
      data-column-id={column.id}
      aria-label={`Columna ${column.title}`}
      onDragOver={handlers.columnDragOver(index)}
      onDrop={handlers.columnDrop(index)}
      className={cn(
        'relative flex w-72 shrink-0 flex-col rounded-xl bg-neutral-100/80 transition-colors duration-150 dark:bg-neutral-900/70',
        isForeignDrop && 'bg-indigo-500/5 ring-2 ring-indigo-500/60 dark:bg-indigo-500/10',
        isDraggingThisColumn && 'opacity-40',
      )}
    >
      {columnInsertIndex === index && <ColumnInsertLine side="left" />}

      <header className="flex items-center gap-1 px-2 pt-2 pb-1">
        <div
          draggable={!renaming}
          onDragStart={handlers.columnDragStart(column.id, index)}
          onDragEnd={handlers.dragEnd}
          title="Arrastra para reordenar la columna"
          className="flex min-w-0 flex-1 cursor-grab items-center gap-1.5 rounded-md px-1 py-0.5 hover:bg-neutral-200/70 active:cursor-grabbing dark:hover:bg-neutral-800"
        >
          <GripVertical size={14} className="shrink-0 text-neutral-400 dark:text-neutral-500" />
          <span className={cn('h-2 w-2 shrink-0 rounded-full', columnAccent(column.color))} />
          <InlineEdit
            className="min-w-0 flex-1"
            doubleClick
            editSignal={renameSignal}
            onEditingChange={setRenaming}
            ariaLabel={`nombre de la columna ${column.title}`}
            value={column.title}
            onSave={(title) => updateColumn(board.id, column.id, { title })}
          >
            <h2 className="truncate text-xs font-semibold tracking-wide text-neutral-600 uppercase dark:text-neutral-300">
              {column.title}
            </h2>
          </InlineEdit>
        </div>

        <span
          title={wipTitle}
          aria-label={wipTitle}
          className={cn('rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums', WIP_STYLES[wip])}
        >
          {wipLabel}
        </span>

        <Button
          variant="ghost"
          size="sm"
          icon
          aria-label={`Añadir tarjeta en ${column.title}`}
          onClick={() => setAddSignal((value) => value + 1)}
        >
          <Plus size={15} />
        </Button>

        <Popover
          align="end"
          className="w-60"
          trigger={(props) => (
            <Button variant="ghost" size="sm" icon aria-label={`Opciones de ${column.title}`} {...props}>
              <MoreHorizontal size={15} />
            </Button>
          )}
        >
          {(close) => (
            <div className="flex flex-col gap-3 p-1.5">
              <div>
                <p className="mb-1.5 px-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">Color</p>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Color de la columna">
                  {columnColors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={column.color === color}
                      title={COLOR_NAMES[color]}
                      onClick={() => updateColumn(board.id, column.id, { color })}
                      className={cn(
                        'flex h-6 w-6 cursor-pointer items-center justify-center rounded-full ring-indigo-500 ring-offset-1 hover:ring-1 dark:ring-offset-neutral-900',
                        column.color === color && 'ring-2',
                      )}
                    >
                      <span
                        className={cn(
                          'block h-4 w-4 rounded-full',
                          color === 'none' && 'border border-dashed border-neutral-400',
                          columnAccent(color),
                        )}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor={`wip-${column.id}`} className="mb-1.5 block px-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Límite WIP
                </label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id={`wip-${column.id}`}
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={wipDraft}
                    onChange={(event) => saveWip(event.target.value)}
                    placeholder="Sin límite"
                    wrapperClassName="flex-1"
                    className="h-8"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={column.wipLimit === null}
                    onClick={() => saveWip('')}
                  >
                    Sin límite
                  </Button>
                </div>
                <p className="mt-1.5 px-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Avisa en ámbar al alcanzar el límite y en rojo al superarlo.
                </p>
              </div>

              <div className="flex flex-col border-t border-neutral-200 pt-2 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    close()
                    setRenameSignal((value) => value + 1)
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <Pencil size={15} className="text-neutral-500" /> Renombrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    openModal({ name: 'deleteColumn', columnId: column.id })
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-red-600 hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 size={15} /> Eliminar columna
                </button>
              </div>
            </div>
          )}
        </Popover>
      </header>

      <div
        onDragOver={handlers.cardDragOver(column.id, cardIds)}
        onDrop={handlers.cardDrop(column.id, cardIds)}
        data-column-body={column.id}
        className={cn('flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2')}
      >
        {cards.map((card, cardIndex) => {
          const isDragged = draggingCard?.cardId === card.id
          // `cardTarget.index` cuenta sin la tarjeta arrastrada. Para dibujar la línea sobre la
          // lista que aún la incluye hay que saltarse su posición si el destino queda después.
          const dropGap = cardTarget
            ? draggedIndex === -1 || cardTarget.index <= draggedIndex
              ? cardTarget.index
              : cardTarget.index + 1
            : null
          const showBefore = dropGap === cardIndex
          const showAfter = dropGap === cards.length && cardIndex === cards.length - 1
          return (
            <div key={card.id} data-card-id={card.id} className="relative">
              {showBefore && <DropLine position="top" />}
              <CardItem
                card={card}
                tags={board.tags}
                dragging={isDragged}
                onOpen={openCard}
                onDragStart={handlers.cardDragStart(card.id, column.id)}
                onDragEnd={handlers.dragEnd}
              />
              {showAfter && <DropLine position="bottom" />}
            </div>
          )
        })}

        {cards.length === 0 && cardTarget && (
          <div className="relative py-3">
            <DropLine position="top" />
          </div>
        )}

        <InlineCardForm
          openSignal={addSignal}
          onCreate={(title) => addCard(board.id, { columnId: column.id, title })}
          ariaLabel={`Título de la nueva tarjeta en ${column.title}`}
        />
      </div>
    </section>
  )
}

/** Línea vertical que marca dónde se soltará una columna. */
export function ColumnInsertLine({ side }: { side: 'left' | 'right' }) {
  return (
    <div
      data-column-insert-line={side}
      aria-hidden
      className={cn(
        'pointer-events-none absolute top-2 bottom-2 z-20 w-0.5 rounded-full bg-indigo-500',
        side === 'left' ? '-left-[9px]' : '-right-[9px]',
      )}
    />
  )
}
