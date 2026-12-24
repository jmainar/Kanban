import { describe, expect, it, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { BoardView } from './BoardView'
import { makeBoard, mockDataTransfer, resetStore } from '../../test/fixtures'
import { useKanbanStore } from '../../store/useKanbanStore'

const store = () => useKanbanStore.getState()
const board = () => store().boards[0]
const card = (id: string) => board().cards.find((c) => c.id === id)

const CARD_HEIGHT = 40

function column(name: string): HTMLElement {
  return screen.getByRole('region', { name: `Columna ${name}` })
}

function body(name: string): HTMLElement {
  const element = column(name).querySelector<HTMLElement>('[data-column-body]')
  if (!element) throw new Error(`No se encontró el cuerpo de la columna ${name}`)
  return element
}

/** jsdom no calcula diseños: se simulan las posiciones verticales de las tarjetas de una columna. */
function mockCardRects(columnName: string, tops: number[]): void {
  const wrappers = Array.from(column(columnName).querySelectorAll<HTMLElement>('[data-card-id]'))
  expect(wrappers).toHaveLength(tops.length)
  wrappers.forEach((wrapper, index) => {
    const top = tops[index]
    wrapper.getBoundingClientRect = () =>
      ({
        top,
        bottom: top + CARD_HEIGHT,
        left: 0,
        right: 288,
        width: 288,
        height: CARD_HEIGHT,
        x: 0,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect
  })
}

/** Simula la posición horizontal de una columna para decidir si el puntero está en su mitad izquierda. */
function mockColumnRect(columnName: string, left: number, width = 200): void {
  column(columnName).getBoundingClientRect = () =>
    ({ top: 0, bottom: 400, left, right: left + width, width, height: 400, x: left, y: 0, toJSON: () => ({}) }) as DOMRect
}

function cardButtons(columnName: string): string[] {
  return within(column(columnName))
    .getAllByRole('button', { name: /^Abrir tarjeta/ })
    .map((button) => button.getAttribute('aria-label') ?? '')
}

type DataTransferStub = ReturnType<typeof mockDataTransfer>

/**
 * jsdom no implementa `DragEvent` (los eventos de arrastre serían `Event` sin coordenadas),
 * así que se simula el arrastre nativo con un `MouseEvent` que lleva `clientX/clientY` y
 * un `dataTransfer` adjunto.
 */
function fireDrag(
  element: Element,
  type: 'dragstart' | 'dragover' | 'drop' | 'dragend',
  options: { clientX?: number; clientY?: number; dataTransfer?: DataTransferStub } = {},
): boolean {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: options.clientX ?? 0,
    clientY: options.clientY ?? 0,
  })
  Object.defineProperty(event, 'dataTransfer', { value: options.dataTransfer ?? mockDataTransfer() })
  return fireEvent(element, event)
}

describe('BoardView', () => {
  beforeEach(() => resetStore())

  it('muestra las columnas con sus tarjetas y el contador de tarjetas', () => {
    render(<BoardView />)

    expect(screen.getAllByRole('region')).toHaveLength(3)
    expect(within(column('Pendientes')).getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).toBeInTheDocument()
    expect(within(column('En curso')).getByRole('button', { name: 'Abrir tarjeta Documentar la API' })).toBeInTheDocument()
    // «Pendientes» no tiene límite; «En curso» muestra tarjetas / límite
    expect(within(column('Pendientes')).getByText(/^2$/)).toBeInTheDocument()
    expect(within(column('En curso')).getByText('1 / 2')).toBeInTheDocument()
  })

  it('crea tarjetas inline al final de la columna y mantiene el formulario abierto', () => {
    render(<BoardView />)

    fireEvent.click(within(column('Pendientes')).getByRole('button', { name: '+ Añadir tarjeta' }))
    const input = within(column('Pendientes')).getByRole('textbox', { name: 'Título de la nueva tarjeta en Pendientes' })
    fireEvent.change(input, { target: { value: '  Llamar al proveedor  ' } })
    fireEvent.submit(input.closest('form')!)

    const created = store().boards[0].cards.find((c) => c.title === 'Llamar al proveedor')
    expect(created).toMatchObject({ columnId: 'col_todo', order: 2 })
    expect(within(column('Pendientes')).getByRole('textbox', { name: 'Título de la nueva tarjeta en Pendientes' })).toHaveValue('')
  })

  it('avisa en ámbar al alcanzar el límite WIP y en rojo al superarlo', () => {
    render(<BoardView />)

    act(() => store().addCard('board_1', { columnId: 'col_doing', title: 'Segunda' }))
    const reached = within(column('En curso')).getByLabelText('Límite WIP alcanzado (2 de 2)')
    expect(reached).toHaveTextContent('2 / 2')
    expect(reached.className).toContain('bg-amber-500/20')

    act(() => store().addCard('board_1', { columnId: 'col_doing', title: 'Tercera' }))
    const exceeded = within(column('En curso')).getByLabelText('Límite WIP superado (3 de 2)')
    expect(exceeded).toHaveTextContent('3 / 2')
    expect(exceeded.className).toContain('bg-red-500/20')
  })

  it('mueve una tarjeta a otra columna con arrastre nativo y muestra la línea de destino', () => {
    const { container } = render(<BoardView />)
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    fireDrag(body('Hecho'), 'dragover', { dataTransfer })

    expect(container.querySelector('[data-drop-line]')).toBeInTheDocument()

    fireDrag(body('Hecho'), 'drop', { dataTransfer })

    expect(card('card_design')).toMatchObject({ columnId: 'col_done', order: 1 })
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'card_design')
    expect(container.querySelector('[data-drop-line]')).not.toBeInTheDocument()
    expect(card('card_fix')).toMatchObject({ columnId: 'col_todo', order: 0 })
  })

  it('reordena columnas con arrastre nativo', () => {
    const dataTransfer = mockDataTransfer()
    render(<BoardView />)

    const handle = screen.getAllByTitle('Arrastra para reordenar la columna')[0]
    fireDrag(handle, 'dragstart', { dataTransfer })
    fireDrag(column('En curso'), 'dragover', { dataTransfer })
    fireDrag(column('En curso'), 'drop', { dataTransfer })

    expect(store().boards[0].columns.map((c) => c.id)).toEqual(['col_doing', 'col_todo', 'col_done'])
    expect(store().boards[0].columns.map((c) => c.order)).toEqual([0, 1, 2])
  })

  it('ignora un arrastre que termina fuera de una columna', () => {
    render(<BoardView />)
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragend')

    expect(card('card_design')?.columnId).toBe('col_todo')
    expect(store().past).toHaveLength(0)
  })

  it('crea una columna nueva desde el tablero', () => {
    render(<BoardView />)

    fireEvent.click(screen.getByRole('button', { name: 'Nueva columna' }))
    const input = screen.getByRole('textbox', { name: 'Título de la nueva columna' })
    fireEvent.change(input, { target: { value: 'En revisión' } })
    fireEvent.submit(input.closest('form')!)

    expect(store().boards[0].columns.map((c) => c.title)).toEqual(['Pendientes', 'En curso', 'Hecho', 'En revisión'])
  })

  it('avisa cuando la búsqueda no encuentra tarjetas y permite limpiarla', () => {
    act(() => useKanbanStore.getState().setSearch('inexistente'))
    render(<BoardView />)

    expect(screen.getByText('No hay tarjetas que coincidan')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda y filtros' }))

    expect(store().search).toBe('')
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).toBeInTheDocument()
  })

  it('abre la tarjeta al hacer clic', () => {
    render(<BoardView />)

    fireEvent.click(screen.getByRole('button', { name: 'Abrir tarjeta Corregir el error de login' }))

    expect(store().activeCardId).toBe('card_fix')
  })

  it('soltar en la parte superior de la lista coloca la tarjeta al principio con su línea', () => {
    const { container } = render(<BoardView />)
    mockCardRects('Pendientes', [100, 150])
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Corregir el error de login' }), 'dragstart', { dataTransfer })
    const target = body('Pendientes')
    fireDrag(target, 'dragover', { dataTransfer, clientY: 80 })

    const line = container.querySelector('[data-drop-line]')
    expect(line).toHaveAttribute('data-drop-line', 'top')
    expect(line?.closest('[data-card-id]')).toHaveAttribute('data-card-id', 'card_design')
    // Arrastrar dentro de la misma columna no resalta la columna como destino externo
    expect(column('Pendientes').className).not.toContain('ring-indigo-500')

    fireDrag(target, 'drop', { dataTransfer, clientY: 80 })

    expect(cardButtons('Pendientes')).toEqual([
      'Abrir tarjeta Corregir el error de login',
      'Abrir tarjeta Diseñar la portada',
    ])
    expect(card('card_fix')?.order).toBe(0)
    expect(card('card_design')?.order).toBe(1)
    expect(container.querySelector('[data-drop-line]')).toBeNull()
    expect(store().past).toHaveLength(1)
  })

  it('soltar por debajo de la última tarjeta la envía al final con la línea inferior', () => {
    const { container } = render(<BoardView />)
    mockCardRects('Pendientes', [100, 150])
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    const target = body('Pendientes')
    fireDrag(target, 'dragover', { dataTransfer, clientY: 400 })

    const line = container.querySelector('[data-drop-line]')
    expect(line).toHaveAttribute('data-drop-line', 'bottom')
    expect(line?.closest('[data-card-id]')).toHaveAttribute('data-card-id', 'card_fix')

    fireDrag(target, 'drop', { dataTransfer, clientY: 400 })

    expect(cardButtons('Pendientes')).toEqual([
      'Abrir tarjeta Corregir el error de login',
      'Abrir tarjeta Diseñar la portada',
    ])
    expect(card('card_fix')?.order).toBe(0)
    expect(card('card_design')?.order).toBe(1)
  })

  it('soltar entre dos tarjetas inserta en esa posición intermedia', () => {
    act(() => {
      store().addCard('board_1', { columnId: 'col_todo', title: 'Tercera tarjeta' })
    })
    const { container } = render(<BoardView />)
    mockCardRects('Pendientes', [100, 150, 200])
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Tercera tarjeta' }), 'dragstart', { dataTransfer })
    const target = body('Pendientes')
    // Entre la primera (centro en 120) y la segunda (centro en 170)
    fireDrag(target, 'dragover', { dataTransfer, clientY: 140 })

    const line = container.querySelector('[data-drop-line]')
    expect(line).toHaveAttribute('data-drop-line', 'top')
    expect(line?.closest('[data-card-id]')).toHaveAttribute('data-card-id', 'card_fix')

    fireDrag(target, 'drop', { dataTransfer, clientY: 140 })

    expect(cardButtons('Pendientes')).toEqual([
      'Abrir tarjeta Diseñar la portada',
      'Abrir tarjeta Tercera tarjeta',
      'Abrir tarjeta Corregir el error de login',
    ])
    const ordered = board()
      .cards.filter((c) => c.columnId === 'col_todo')
      .sort((a, b) => a.order - b.order)
    expect(ordered.map((c) => c.order)).toEqual([0, 1, 2])
    // La tarjeta arrastrada no se duplica ni se pierde
    expect(board().cards).toHaveLength(5)
  })

  it('soltar sobre una columna vacía muestra la línea, resalta el destino y coloca la tarjeta', () => {
    const base = makeBoard()
    resetStore([{ ...base, cards: base.cards.filter((c) => c.columnId !== 'col_done') }])
    render(<BoardView />)
    expect(within(column('Hecho')).queryAllByRole('button', { name: /^Abrir tarjeta/ })).toHaveLength(0)
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    const emptyBody = body('Hecho')
    fireDrag(emptyBody, 'dragover', { dataTransfer, clientY: 300 })

    const line = emptyBody.querySelector('[data-drop-line]')
    expect(line).toHaveAttribute('data-drop-line', 'top')
    expect(column('Hecho').className).toContain('ring-indigo-500')

    fireDrag(emptyBody, 'drop', { dataTransfer, clientY: 300 })

    expect(card('card_design')).toMatchObject({ columnId: 'col_done', order: 0 })
    expect(cardButtons('Hecho')).toEqual(['Abrir tarjeta Diseñar la portada'])
    expect(emptyBody.querySelector('[data-drop-line]')).toBeNull()
    expect(column('Hecho').className).not.toContain('ring-indigo-500')
  })

  it('soltar una tarjeta en la posición que ya ocupa no registra historial', () => {
    const { container } = render(<BoardView />)
    mockCardRects('Pendientes', [100, 150])
    const dataTransfer = mockDataTransfer()

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    const target = body('Pendientes')
    fireDrag(target, 'dragover', { dataTransfer, clientY: 80 })

    const line = container.querySelector('[data-drop-line]')
    expect(line).toHaveAttribute('data-drop-line', 'top')
    expect(line?.closest('[data-card-id]')).toHaveAttribute('data-card-id', 'card_design')

    fireDrag(target, 'drop', { dataTransfer, clientY: 80 })

    expect(card('card_design')).toMatchObject({ columnId: 'col_todo', order: 0 })
    expect(cardButtons('Pendientes')).toEqual([
      'Abrir tarjeta Diseñar la portada',
      'Abrir tarjeta Corregir el error de login',
    ])
    expect(store().past).toHaveLength(0)
    expect(container.querySelector('[data-drop-line]')).toBeNull()
  })

  it('reordena columnas mostrando la línea en el extremo y en el inicio correctos', () => {
    const { container } = render(<BoardView />)
    mockColumnRect('Pendientes', 0)
    mockColumnRect('En curso', 220)
    mockColumnRect('Hecho', 440)
    const dataTransfer = mockDataTransfer()

    // Arrastrar la primera columna a la mitad derecha de la última
    fireDrag(screen.getAllByTitle('Arrastra para reordenar la columna')[0], 'dragstart', { dataTransfer })
    fireDrag(column('Hecho'), 'dragover', { dataTransfer, clientX: 600 })

    expect(column('Pendientes').className).toContain('opacity-40')
    expect(container.querySelector('[data-column-insert-line="right"]')).toBeInTheDocument()
    expect(column('Hecho').querySelector('[data-column-insert-line]')).toBeNull()

    fireDrag(column('Hecho'), 'drop', { dataTransfer, clientX: 600 })

    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])
    expect(container.querySelector('[data-column-insert-line]')).toBeNull()
    expect(column('Hecho').className).not.toContain('opacity-40')

    // Tras deshacer, arrastrar la última columna a la mitad izquierda de la primera
    act(() => store().undo())
    expect(board().columns.map((c) => c.id)).toEqual(['col_todo', 'col_doing', 'col_done'])

    fireDrag(screen.getAllByTitle('Arrastra para reordenar la columna')[2], 'dragstart', { dataTransfer })
    fireDrag(column('Pendientes'), 'dragover', { dataTransfer, clientX: 20 })

    expect(column('Pendientes').querySelector('[data-column-insert-line="left"]')).toBeInTheDocument()
    expect(container.querySelector('[data-column-insert-line="right"]')).toBeNull()

    fireDrag(column('Pendientes'), 'drop', { dataTransfer, clientX: 20 })

    expect(board().columns.map((c) => c.id)).toEqual(['col_done', 'col_todo', 'col_doing'])
    expect(board().columns.map((c) => c.order)).toEqual([0, 1, 2])
    // Las tarjetas siguen en sus columnas
    expect(card('card_design')?.columnId).toBe('col_todo')
    expect(card('card_release')?.columnId).toBe('col_done')
  })

  it('no pierde tarjetas si se intenta soltar en una columna que ya no existe', () => {
    const { container } = render(<BoardView />)
    const dataTransfer = mockDataTransfer()
    const staleBody = body('Hecho')

    fireDrag(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }), 'dragstart', { dataTransfer })
    fireDrag(staleBody, 'dragover', { dataTransfer })
    // Mientras se arrastra, la columna de destino desaparece (por ejemplo, se elimina desde el store)
    act(() => store().deleteColumn('board_1', 'col_done', { moveCardsTo: 'col_todo' }))

    const cardsBeforeDrop = JSON.stringify(board().cards)
    fireDrag(staleBody, 'drop', { dataTransfer })
    fireEvent.dragEnd(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' }))

    expect(JSON.stringify(board().cards)).toBe(cardsBeforeDrop)
    expect(card('card_design')?.columnId).toBe('col_todo')
    expect(container.querySelector('[data-drop-line]')).toBeNull()
  })
})
