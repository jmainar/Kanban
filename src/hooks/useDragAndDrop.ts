import { useRef, useState, type DragEvent } from 'react'
import { useKanbanStore } from '../store/useKanbanStore'

export type DragState =
  | { type: 'card'; cardId: string; fromColumnId: string }
  | { type: 'column'; columnId: string; fromIndex: number }

export type DropTarget =
  /** `index` es la posición dentro de la columna de destino, sin contar la tarjeta arrastrada */
  | { type: 'card'; columnId: string; index: number }
  /** `index` es la posición de inserción entre columnas */
  | { type: 'column'; index: number }
  | null

export interface DragHandlers {
  cardDragStart: (cardId: string, columnId: string) => (event: DragEvent<HTMLElement>) => void
  /** Se asocia al cuerpo de cada columna; `cardIds` son las tarjetas visibles en orden. */
  cardDragOver: (columnId: string, cardIds: string[]) => (event: DragEvent<HTMLElement>) => void
  cardDrop: (columnId: string, cardIds: string[]) => (event: DragEvent<HTMLElement>) => void
  columnDragStart: (columnId: string, fromIndex: number) => (event: DragEvent<HTMLElement>) => void
  /** Se asocia a cada columna; `index` es su posición actual. */
  columnDragOver: (index: number) => (event: DragEvent<HTMLElement>) => void
  /** Se asocia a cada columna; `index` es su posición actual. */
  columnDrop: (index: number) => (event: DragEvent<HTMLElement>) => void
  dragEnd: () => void
}

function sameTarget(a: DropTarget, b: DropTarget): boolean {
  if (a === b) return true
  if (!a || !b || a.type !== b.type) return false
  return a.index === b.index && (a.type === 'column' || a.columnId === (b as { columnId: string }).columnId)
}

/** Posición del puntero respecto a las tarjetas visibles de una columna (0 = antes de la primera). */
function indexFromPointer(event: DragEvent<HTMLElement>, cardIds: string[], excludeId: string | null): number {
  const others = cardIds.filter((id) => id !== excludeId)
  const elements = new Map<string, HTMLElement>()
  event.currentTarget.querySelectorAll<HTMLElement>('[data-card-id]').forEach((element) => {
    const id = element.dataset.cardId
    if (id) elements.set(id, element)
  })
  for (let i = 0; i < others.length; i += 1) {
    const element = elements.get(others[i])
    if (!element) continue
    const rect = element.getBoundingClientRect()
    if (event.clientY < rect.top + rect.height / 2) return i
  }
  return others.length
}

/** Indica si el puntero está en la mitad izquierda de la columna (se insertaría antes de ella). */
function isBeforeColumn(event: DragEvent<HTMLElement>): boolean {
  const rect = event.currentTarget.getBoundingClientRect()
  return event.clientX < rect.left + rect.width / 2
}

/**
 * Drag & Drop nativo (HTML5) para tarjetas y columnas del tablero activo.
 * No usa ninguna librería externa: solo `draggable`, `dragover` y `drop`.
 */
export function useDragAndDrop(boardId: string) {
  const moveCard = useKanbanStore((state) => state.moveCard)
  const moveColumn = useKanbanStore((state) => state.moveColumn)
  const [dragging, setDragging] = useState<DragState | null>(null)
  const [target, setTarget] = useState<DropTarget>(null)
  // Copia sincrónica del estado de arrastre para que `drop` vea siempre el último valor.
  const draggingRef = useRef<DragState | null>(null)

  const begin = (state: DragState) => {
    draggingRef.current = state
    setDragging(state)
    setTarget(null)
  }

  const reset = () => {
    draggingRef.current = null
    setDragging(null)
    setTarget(null)
  }

  const updateTarget = (next: DropTarget) => setTarget((prev) => (sameTarget(prev, next) ? prev : next))

  const cardDragStart =
    (cardId: string, columnId: string) =>
    (event: DragEvent<HTMLElement>): void => {
      event.dataTransfer?.setData('text/plain', cardId)
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
      begin({ type: 'card', cardId, fromColumnId: columnId })
    }

  const cardDragOver =
    (columnId: string, cardIds: string[]) =>
    (event: DragEvent<HTMLElement>): void => {
      const current = draggingRef.current
      if (current?.type !== 'card') return
      event.preventDefault()
      event.stopPropagation()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
      updateTarget({ type: 'card', columnId, index: indexFromPointer(event, cardIds, current.cardId) })
    }

  const cardDrop =
    (columnId: string, cardIds: string[]) =>
    (event: DragEvent<HTMLElement>): void => {
      const current = draggingRef.current
      if (current?.type !== 'card') return
      event.preventDefault()
      event.stopPropagation()
      const index = indexFromPointer(event, cardIds, current.cardId)
      // Si la columna ya no existe, el store ignora el movimiento y la tarjeta se conserva.
      moveCard(boardId, current.cardId, columnId, index)
      reset()
    }

  const columnDragStart =
    (columnId: string, fromIndex: number) =>
    (event: DragEvent<HTMLElement>): void => {
      event.dataTransfer?.setData('text/plain', columnId)
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
      begin({ type: 'column', columnId, fromIndex })
    }

  const columnDragOver =
    (index: number) =>
    (event: DragEvent<HTMLElement>): void => {
      const current = draggingRef.current
      if (current?.type !== 'column') return
      event.preventDefault()
      event.stopPropagation()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
      updateTarget({ type: 'column', index: isBeforeColumn(event) ? index : index + 1 })
    }

  const columnDrop =
    (index: number) =>
    (event: DragEvent<HTMLElement>): void => {
      const current = draggingRef.current
      if (current?.type !== 'column') return
      event.preventDefault()
      event.stopPropagation()
      // La posición se recalcula con el propio evento: así el drop es correcto aunque no haya habido dragover.
      const insertion = isBeforeColumn(event) ? index : index + 1
      // Al extraer la columna, las posiciones posteriores se desplazan una unidad.
      const destination = insertion > current.fromIndex ? insertion - 1 : insertion
      moveColumn(boardId, current.columnId, destination)
      reset()
    }

  /**
   * Posición de la línea de inserción entre columnas, en la misma escala que el array
   * que se está mostrando: 0 = antes de la primera columna, N = después de la última.
   */
  const columnInsertIndex = dragging?.type === 'column' && target?.type === 'column' ? target.index : null

  const handlers: DragHandlers = {
    cardDragStart,
    cardDragOver,
    cardDrop,
    columnDragStart,
    columnDragOver,
    columnDrop,
    dragEnd: reset,
  }

  return {
    dragging,
    target,
    columnInsertIndex,
    handlers,
  }
}
