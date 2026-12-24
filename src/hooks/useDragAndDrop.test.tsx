import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DragEvent } from 'react'
import { act, renderHook } from '@testing-library/react'
import { useDragAndDrop } from './useDragAndDrop'
import { mockDataTransfer, resetStore } from '../test/fixtures'
import { useKanbanStore } from '../store/useKanbanStore'

const store = () => useKanbanStore.getState()
const board = () => store().boards[0]
const card = (id: string) => board().cards.find((c) => c.id === id)

type FakeDragEvent = DragEvent<HTMLElement> & {
  preventDefault: ReturnType<typeof vi.fn>
  stopPropagation: ReturnType<typeof vi.fn>
}

interface EventOptions {
  dataTransfer?: ReturnType<typeof mockDataTransfer> | null
  currentTarget?: HTMLElement
  clientX?: number
  clientY?: number
}

/** Evento de arrastre mínimo, con `currentTarget` controlable (en React es de solo lectura). */
function dragEvent(options: EventOptions = {}): FakeDragEvent {
  return {
    dataTransfer: options.dataTransfer === undefined ? mockDataTransfer() : options.dataTransfer,
    currentTarget: options.currentTarget ?? document.createElement('div'),
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
  } as unknown as FakeDragEvent
}

function box(left: number, width: number): HTMLElement {
  const element = document.createElement('section')
  element.getBoundingClientRect = () =>
    ({ left, top: 0, right: left + width, bottom: 0, width, height: 0, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
  return element
}

describe('useDragAndDrop', () => {
  beforeEach(() => resetStore())

  it('inicia el arrastre de una tarjeta, marca el destino y lo limpia al terminar', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const dataTransfer = mockDataTransfer()

    act(() => result.current.handlers.cardDragStart('card_design', 'col_todo')(dragEvent({ dataTransfer })))
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'card_design')
    expect(result.current.dragging).toEqual({ type: 'card', cardId: 'card_design', fromColumnId: 'col_todo' })

    act(() => result.current.handlers.cardDragOver('col_done', [])(dragEvent()))
    expect(result.current.target).toEqual({ type: 'card', columnId: 'col_done', index: 0 })

    act(() => result.current.handlers.dragEnd())
    expect(result.current.dragging).toBeNull()
    expect(result.current.target).toBeNull()
  })

  it('no falla si el navegador no entrega dataTransfer', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))

    act(() => result.current.handlers.cardDragStart('card_design', 'col_todo')(dragEvent({ dataTransfer: null })))
    expect(result.current.dragging).toEqual({ type: 'card', cardId: 'card_design', fromColumnId: 'col_todo' })

    const over = dragEvent({ dataTransfer: null })
    act(() => result.current.handlers.cardDragOver('col_doing', [])(over))
    expect(over.preventDefault).toHaveBeenCalled()
  })

  it('soltar sobre una columna inexistente no pierde la tarjeta ni registra historial', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const before = JSON.stringify(board())

    act(() => result.current.handlers.cardDragStart('card_design', 'col_todo')(dragEvent()))
    const over = dragEvent()
    act(() => result.current.handlers.cardDragOver('col_fantasma', ['card_design'])(over))
    expect(over.preventDefault).toHaveBeenCalled()

    const drop = dragEvent()
    act(() => result.current.handlers.cardDrop('col_fantasma', ['card_design'])(drop))

    expect(drop.preventDefault).toHaveBeenCalled()
    expect(JSON.stringify(board())).toBe(before)
    expect(card('card_design')).toMatchObject({ columnId: 'col_todo', order: 0 })
    expect(store().past).toHaveLength(0)
    // El estado de arrastre se limpia aunque el destino no exista
    expect(result.current.dragging).toBeNull()
    expect(result.current.target).toBeNull()
  })

  it('soltar en una columna vacía inserta la tarjeta en la posición 0', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))

    act(() => result.current.handlers.cardDragStart('card_design', 'col_todo')(dragEvent()))
    act(() => result.current.handlers.cardDrop('col_done', [])(dragEvent({ clientY: 999 })))

    expect(card('card_design')).toMatchObject({ columnId: 'col_done', order: 0 })
    const done = board()
      .cards.filter((c) => c.columnId === 'col_done')
      .sort((a, b) => a.order - b.order)
    expect(done.map((c) => c.id)).toEqual(['card_design', 'card_release'])
  })

  it('ignora eventos de tarjeta mientras se arrastra una columna y viceversa', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))

    // Arrastrando una columna
    act(() => result.current.handlers.columnDragStart('col_todo', 0)(dragEvent()))
    const cardOver = dragEvent()
    act(() => result.current.handlers.cardDragOver('col_done', [])(cardOver))
    expect(cardOver.preventDefault).not.toHaveBeenCalled()
    expect(result.current.target).toBeNull()

    act(() => result.current.handlers.cardDrop('col_done', [])(dragEvent()))
    expect(card('card_design')?.columnId).toBe('col_todo')
    act(() => result.current.handlers.dragEnd())

    // Arrastrando una tarjeta
    act(() => result.current.handlers.cardDragStart('card_design', 'col_todo')(dragEvent()))
    const columnOver = dragEvent({ currentTarget: box(0, 100), clientX: 10 })
    act(() => result.current.handlers.columnDragOver(1)(columnOver))
    expect(columnOver.preventDefault).not.toHaveBeenCalled()
    expect(result.current.columnInsertIndex).toBeNull()

    act(() => result.current.handlers.columnDrop(1)(dragEvent()))
    expect(board().columns.map((c) => c.id)).toEqual(['col_todo', 'col_doing', 'col_done'])
    expect(store().past).toHaveLength(0)
  })

  it('inserta una columna antes de la primera si se suelta en su mitad izquierda', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const first = box(0, 100)

    act(() => result.current.handlers.columnDragStart('col_done', 2)(dragEvent()))
    act(() => result.current.handlers.columnDragOver(0)(dragEvent({ currentTarget: first, clientX: 10 })))
    expect(result.current.target).toEqual({ type: 'column', index: 0 })
    expect(result.current.columnInsertIndex).toBe(0)

    act(() => result.current.handlers.columnDrop(0)(dragEvent({ currentTarget: first, clientX: 10 })))
    expect(board().columns.map((c) => c.id)).toEqual(['col_done', 'col_todo', 'col_doing'])
    expect(board().columns.map((c) => c.order)).toEqual([0, 1, 2])
    expect(result.current.dragging).toBeNull()
  })

  it('marca la línea al final y coloca la columna al final al soltar en la mitad derecha de la última', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const last = box(200, 100)

    act(() => result.current.handlers.columnDragStart('col_todo', 0)(dragEvent()))
    act(() => result.current.handlers.columnDragOver(2)(dragEvent({ currentTarget: last, clientX: 280 })))
    expect(result.current.target).toEqual({ type: 'column', index: 3 })
    expect(result.current.columnInsertIndex).toBe(3)

    act(() => result.current.handlers.columnDrop(2)(dragEvent({ currentTarget: last, clientX: 280 })))
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])
  })

  it('calcula la inserción en el propio drop aunque no haya habido dragover', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const last = box(200, 100)

    act(() => result.current.handlers.columnDragStart('col_todo', 0)(dragEvent()))
    expect(result.current.target).toBeNull()

    act(() => result.current.handlers.columnDrop(2)(dragEvent({ currentTarget: last, clientX: 280 })))
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])
    expect(store().past).toHaveLength(1)
  })

  it('soltar una columna en su propia posición no cambia el orden ni registra historial', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const own = box(0, 100)

    act(() => result.current.handlers.columnDragStart('col_todo', 0)(dragEvent()))
    act(() => result.current.handlers.columnDragOver(0)(dragEvent({ currentTarget: own, clientX: 90 })))
    expect(result.current.columnInsertIndex).toBe(1)

    act(() => result.current.handlers.columnDrop(0)(dragEvent({ currentTarget: own, clientX: 90 })))
    expect(board().columns.map((c) => c.id)).toEqual(['col_todo', 'col_doing', 'col_done'])
    expect(store().past).toHaveLength(0)
  })

  it('deshacer tras reordenar columnas con el hook devuelve el orden original', () => {
    const { result } = renderHook(() => useDragAndDrop('board_1'))
    const last = box(200, 100)

    act(() => result.current.handlers.columnDragStart('col_todo', 0)(dragEvent()))
    act(() => result.current.handlers.columnDrop(2)(dragEvent({ currentTarget: last, clientX: 280 })))
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])

    act(() => store().undo())
    expect(board().columns.map((c) => c.id)).toEqual(['col_todo', 'col_doing', 'col_done'])
  })
})
