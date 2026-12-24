import { describe, expect, it, beforeEach, vi } from 'vitest'
import { HISTORY_LIMIT, STORAGE_KEY, useKanbanStore } from './useKanbanStore'
import { makeBoard, resetStore } from '../test/fixtures'
import { getWipStatus } from '../utils/filters'

const state = () => useKanbanStore.getState()
const board = () => state().boards[0]
const card = (id: string) => board().cards.find((c) => c.id === id)

describe('useKanbanStore · tarjetas', () => {
  beforeEach(() => resetStore())

  it('crea una tarjeta al final de su columna', () => {
    state().addCard('board_1', { columnId: 'col_todo', title: '  Nueva idea  ' })

    const created = board().cards.find((c) => c.title === 'Nueva idea')
    expect(created).toMatchObject({ columnId: 'col_todo', order: 2, priority: 'medium', archived: false, deletedAt: null })
  })

  it('edita título, descripción, prioridad, etiquetas, fecha y subtareas', () => {
    state().updateCard('board_1', 'card_design', {
      title: 'Diseñar la portada v2',
      description: '**Markdown**',
      priority: 'high',
      tagIds: ['tag_bug'],
      dueDate: '2026-02-01',
      subtasks: [{ id: 's1', title: 'Única', completed: true }],
    })

    expect(card('card_design')).toMatchObject({
      title: 'Diseñar la portada v2',
      description: '**Markdown**',
      priority: 'high',
      tagIds: ['tag_bug'],
      dueDate: '2026-02-01',
      subtasks: [{ id: 's1', title: 'Única', completed: true }],
    })
  })

  it('archiva, desarchiva, envía a la papelera, restaura y elimina definitivamente', () => {
    state().archiveCard('board_1', 'card_fix')
    expect(card('card_fix')).toMatchObject({ archived: true, deletedAt: null })

    state().archiveCard('board_1', 'card_fix', false)
    expect(card('card_fix')?.archived).toBe(false)

    state().trashCard('board_1', 'card_fix')
    expect(card('card_fix')?.deletedAt).not.toBeNull()

    state().restoreCard('board_1', 'card_fix', 'col_done')
    expect(card('card_fix')).toMatchObject({ deletedAt: null, archived: false, columnId: 'col_done' })

    state().trashCard('board_1', 'card_fix')
    state().deleteCardPermanently('board_1', 'card_fix')
    expect(card('card_fix')).toBeUndefined()
  })

  it('vacia la papelera sin tocar las tarjetas activas', () => {
    state().trashCard('board_1', 'card_fix')
    state().emptyTrash('board_1')
    expect(board().cards.map((c) => c.id)).toEqual(['card_design', 'card_api', 'card_release'])
  })

  it('duplica una tarjeta como copia independiente', () => {
    const id = state().duplicateCard('board_1', 'card_design')

    expect(card(id)).toMatchObject({ columnId: 'col_todo', title: 'Diseñar la portada (copia)', order: 1 })
    expect(card(id)?.subtasks.map((s) => s.completed)).toEqual([false, false])
    expect(card(id)?.subtasks[0].id).not.toBe('sub_1')
    // La tarjeta siguiente se desplaza para dejar sitio a la copia
    expect(card('card_fix')?.order).toBe(2)
  })
})

describe('useKanbanStore · reordenamiento', () => {
  beforeEach(() => resetStore())

  it('reordena tarjetas dentro de la misma columna', () => {
    state().moveCard('board_1', 'card_fix', 'col_todo', 0)

    const todo = board().cards.filter((c) => c.columnId === 'col_todo').sort((a, b) => a.order - b.order)
    expect(todo.map((c) => c.id)).toEqual(['card_fix', 'card_design'])
    expect(todo.map((c) => c.order)).toEqual([0, 1])
  })

  it('mueve una tarjeta a otra columna en la posición indicada', () => {
    state().moveCard('board_1', 'card_design', 'col_done', 0)

    const done = board().cards.filter((c) => c.columnId === 'col_done').sort((a, b) => a.order - b.order)
    expect(done.map((c) => c.id)).toEqual(['card_design', 'card_release'])
    expect(board().cards.filter((c) => c.columnId === 'col_todo').map((c) => c.order)).toEqual([0])
  })

  it('limita el índice de destino al tamaño de la columna', () => {
    state().moveCard('board_1', 'card_design', 'col_doing', 99)
    expect(card('card_design')).toMatchObject({ columnId: 'col_doing', order: 1 })

    state().moveCard('board_1', 'card_design', 'col_todo', -5)
    expect(card('card_design')).toMatchObject({ columnId: 'col_todo', order: 0 })
  })

  it('no hace nada si la tarjeta o la columna no existen', () => {
    const before = JSON.stringify(board())

    state().moveCard('board_1', 'card_design', 'col_inexistente', 0)
    state().moveCard('board_1', 'card_inexistente', 'col_done', 0)

    expect(JSON.stringify(board())).toBe(before)
    expect(state().past).toHaveLength(0)
  })

  it('reordena columnas y renumera el orden', () => {
    state().moveColumn('board_1', 'col_todo', 2)

    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])
    expect(board().columns.map((c) => c.order)).toEqual([0, 1, 2])
    // Las tarjetas conservan su columna
    expect(card('card_design')?.columnId).toBe('col_todo')
  })

  it('crea, edita y elimina columnas moviendo sus tarjetas o enviándolas a la papelera', () => {
    const id = state().addColumn('board_1', 'En revisión')
    expect(board().columns.find((c) => c.id === id)).toMatchObject({ title: 'En revisión', order: 3, wipLimit: null })

    state().updateColumn('board_1', id, { title: 'Revisión', color: 'violet', wipLimit: 1 })
    expect(board().columns.find((c) => c.id === id)).toMatchObject({ title: 'Revisión', color: 'violet', wipLimit: 1 })

    state().deleteColumn('board_1', 'col_todo', { moveCardsTo: 'col_done' })
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', id])
    expect(board().columns.map((c) => c.order)).toEqual([0, 1, 2])
    expect(card('card_design')).toMatchObject({ columnId: 'col_done', deletedAt: null })
    expect(card('card_fix')).toMatchObject({ columnId: 'col_done', deletedAt: null })

    state().deleteColumn('board_1', 'col_doing', { trashCards: true })
    expect(card('card_api')?.deletedAt).not.toBeNull()
    expect(board().columns).toHaveLength(2)
  })

  it('restaura a la primera columna si la original ya no existe', () => {
    state().deleteColumn('board_1', 'col_todo', { trashCards: true })
    state().restoreCard('board_1', 'card_design')

    expect(card('card_design')).toMatchObject({ columnId: 'col_doing', deletedAt: null })
  })
})

describe('useKanbanStore · límite WIP', () => {
  beforeEach(() => resetStore())

  it('guarda el límite WIP y permite quitarlo', () => {
    state().updateColumn('board_1', 'col_todo', { wipLimit: 3 })
    expect(board().columns[0].wipLimit).toBe(3)
    state().updateColumn('board_1', 'col_todo', { wipLimit: null })
    expect(board().columns[0].wipLimit).toBeNull()
  })

  it('califica el estado de una columna respecto a su límite', () => {
    expect(getWipStatus(5, null)).toBe('none')
    expect(getWipStatus(1, 3)).toBe('ok')
    expect(getWipStatus(3, 3)).toBe('warning')
    expect(getWipStatus(4, 3)).toBe('exceeded')
  })

  it('no bloquea el movimiento de tarjetas al superar el límite (solo avisa)', () => {
    // «En curso» tiene límite 2 y una tarjeta; caben dos más y la tercera lo supera
    state().moveCard('board_1', 'card_design', 'col_doing', 9)
    state().moveCard('board_1', 'card_fix', 'col_doing', 9)
    const count = board().cards.filter((c) => c.columnId === 'col_doing').length
    expect(count).toBe(3)
    expect(getWipStatus(count, 2)).toBe('exceeded')
  })
})

describe('useKanbanStore · etiquetas', () => {
  beforeEach(() => resetStore())

  it('crea, edita y elimina etiquetas', () => {
    const id = state().createTag('board_1', { name: 'Backend', color: 'blue' })
    expect(board().tags.find((t) => t.id === id)).toEqual({ id, name: 'Backend', color: 'blue' })

    state().updateTag('board_1', id, { name: 'Servidor', color: 'orange' })
    expect(board().tags.find((t) => t.id === id)).toMatchObject({ name: 'Servidor', color: 'orange' })

    state().deleteTag('board_1', 'tag_bug')
    expect(board().tags.map((t) => t.name)).toEqual(['Frontend', 'Servidor'])
    expect(card('card_fix')?.tagIds).toEqual([])
  })
})

describe('useKanbanStore · tableros', () => {
  beforeEach(() => resetStore())

  it('crea un tablero desde una plantilla y lo activa', () => {
    const id = state().createBoard('sprint', 'Sprint 5')

    expect(state().activeBoardId).toBe(id)
    const created = state().boards.find((b) => b.id === id)
    expect(created?.name).toBe('Sprint 5')
    expect(created?.columns.map((c) => c.title)).toEqual(['Historias', 'En curso', 'En revisión', 'QA', 'Terminado'])
    expect(created?.cards.length).toBeGreaterThan(0)
  })

  it('crea un tablero en blanco con una sola columna y sin tarjetas', () => {
    const id = state().createBoard('blank', '')
    const created = state().boards.find((b) => b.id === id)
    expect(created).toMatchObject({ name: 'En blanco', cards: [] })
    expect(created?.columns).toHaveLength(1)
  })

  it('renombra, edita la descripción y elimina el tablero activo', () => {
    const second = state().createBoard('blank', 'Otro tablero')
    state().setActiveBoard('board_1')

    state().updateBoard('board_1', { name: 'Mi tablero', description: 'Notas' })
    expect(board()).toMatchObject({ id: 'board_1', name: 'Mi tablero', description: 'Notas' })

    state().deleteBoard('board_1')
    expect(state().boards.map((b) => b.id)).toEqual([second])
    expect(state().activeBoardId).toBe(second)
  })
})

describe('useKanbanStore · deshacer y rehacer', () => {
  beforeEach(() => resetStore())

  it('deshace y rehace la creación de una tarjeta', () => {
    state().addCard('board_1', { columnId: 'col_todo', title: 'Temporal' })
    expect(state().past).toHaveLength(1)

    state().undo()
    expect(board().cards.some((c) => c.title === 'Temporal')).toBe(false)
    expect(state().past).toHaveLength(0)

    state().redo()
    expect(board().cards.some((c) => c.title === 'Temporal')).toBe(true)
  })

  it('deshace movimientos, ediciones, archivado, papelera, borrado y reordenado de columnas', () => {
    const before = JSON.stringify(board())

    state().moveCard('board_1', 'card_design', 'col_done', 0)
    state().updateCard('board_1', 'card_fix', { title: 'Otro título' })
    state().archiveCard('board_1', 'card_api')
    state().trashCard('board_1', 'card_release')
    state().deleteCardPermanently('board_1', 'card_release')
    state().moveColumn('board_1', 'col_todo', 1)
    expect(state().past).toHaveLength(6)

    for (let i = 0; i < 6; i += 1) state().undo()
    expect(JSON.stringify(board())).toBe(before)

    for (let i = 0; i < 6; i += 1) state().redo()
    expect(card('card_design')?.columnId).toBe('col_done')
    expect(card('card_fix')?.title).toBe('Otro título')
    expect(card('card_api')?.archived).toBe(true)
    expect(card('card_release')).toBeUndefined()
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_todo', 'col_done'])
  })

  it('deshace la eliminación de un tablero', () => {
    const second = state().createBoard('blank', 'Otro tablero')
    state().deleteBoard('board_1')
    expect(state().boards).toHaveLength(1)

    state().undo()
    expect(state().boards.map((b) => b.id)).toEqual(['board_1', second])
    expect(state().activeBoardId).toBe(second)
  })

  it('descarta el futuro al hacer un cambio nuevo tras deshacer', () => {
    state().addCard('board_1', { columnId: 'col_todo', title: 'A' })
    state().undo()
    expect(state().future).toHaveLength(1)

    state().addCard('board_1', { columnId: 'col_todo', title: 'B' })
    expect(state().future).toHaveLength(0)
    state().redo()
    expect(board().cards.some((c) => c.title === 'A')).toBe(false)
    expect(board().cards.some((c) => c.title === 'B')).toBe(true)
  })

  it('no registra en el historial los cambios que solo afectan a la interfaz', () => {
    const second = state().createBoard('blank', 'Otro')
    const past = state().past.length

    state().setActiveBoard('board_1')
    state().setSearch('texto')
    state().setFilters({ due: 'today' })
    state().setTheme('light')
    state().setView('list')
    state().openCard('card_design')
    state().openModal({ name: 'tags' })

    expect(state().past).toHaveLength(past)
    expect(state().activeBoardId).toBe('board_1')
    expect(second).toBeTruthy()
  })

  it('no registra pasos cuando la acción no cambia nada', () => {
    state().updateCard('board_1', 'card_inexistente', { title: 'Nada' })
    state().updateColumn('board_1', 'col_inexistente', { title: 'Nada' })
    state().moveColumn('board_1', 'col_todo', 0)
    state().archiveCard('board_1', 'card_design', false)
    state().moveCard('board_1', 'card_design', 'col_todo', 0)

    expect(state().past).toHaveLength(0)
  })

  it('reordena en la misma columna sin duplicar tarjetas y conserva los datos', () => {
    state().moveCard('board_1', 'card_fix', 'col_todo', 0)
    state().moveCard('board_1', 'card_fix', 'col_todo', 1)

    const todo = board().cards.filter((c) => c.columnId === 'col_todo')
    expect(todo.map((c) => c.id)).toEqual(['card_design', 'card_fix'])
    expect(todo.map((c) => c.order)).toEqual([0, 1])
    expect(card('card_fix')).toMatchObject({ priority: 'urgent', tagIds: ['tag_bug'] })
    expect(card('card_design')?.subtasks).toHaveLength(2)
    expect(board().cards).toHaveLength(4)
  })

  it('limita el historial a 50 pasos', () => {
    for (let i = 1; i <= 55; i += 1) state().updateCard('board_1', 'card_design', { title: `Versión ${i}` })

    expect(state().past).toHaveLength(50)
    for (let i = 0; i < 50; i += 1) state().undo()
    expect(card('card_design')?.title).toBe('Versión 5')
    state().redo()
    expect(card('card_design')?.title).toBe('Versión 6')
  })

  it('ignora deshacer y rehacer cuando no hay nada en la pila', () => {
    state().undo()
    state().redo()
    expect(board().cards).toHaveLength(4)
  })
})

describe('useKanbanStore · persistencia', () => {
  beforeEach(() => resetStore())

  it('exporta el estado con la versión de esquema y sin el historial', () => {
    state().addCard('board_1', { columnId: 'col_todo', title: 'Temporal' })
    const persisted = JSON.parse(window.localStorage.getItem('kanban-personal') ?? '{}')

    expect(persisted.state.schemaVersion).toBe(1)
    expect(persisted.state.past).toBeUndefined()
    expect(persisted.state.future).toBeUndefined()
    expect(persisted.state.boards[0].cards.some((c: { title: string }) => c.title === 'Temporal')).toBe(true)
    expect(persisted.state.ui).toMatchObject({ theme: 'dark', view: 'board' })
  })

  it('no guarda el historial ni el estado efímero de la interfaz', () => {
    state().addCard('board_1', { columnId: 'col_todo', title: 'Temporal' })
    state().setSearch('algo')
    state().setView('list')
    state().setTheme('light')
    state().toggleSidebar()
    state().openCard('card_fix')

    const persisted = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(persisted.state.search).toBeUndefined()
    expect(persisted.state.activeCardId).toBeUndefined()
    expect(persisted.state.focusCardTitle).toBeUndefined()
    expect(persisted.state.ui).toEqual({ theme: 'light', view: 'list', sidebarCollapsed: true })
  })

  it('rehidrata tema, vista y panel lateral sin dejar propiedades sueltas ni historial', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        state: {
          schemaVersion: 1,
          boards: [makeBoard()],
          activeBoardId: 'board_1',
          ui: { theme: 'light', view: 'list', sidebarCollapsed: true },
        },
        version: 1,
      }),
    )

    await useKanbanStore.persist.rehydrate()

    const rehydrated = useKanbanStore.getState()
    expect(rehydrated.theme).toBe('light')
    expect(rehydrated.view).toBe('list')
    expect(rehydrated.sidebarCollapsed).toBe(true)
    expect(rehydrated.boards).toHaveLength(1)
    expect(rehydrated.past).toEqual([])
    expect(rehydrated.future).toEqual([])
    expect('ui' in rehydrated).toBe(false)
  })
})

describe('useKanbanStore · integridad de datos', () => {
  beforeEach(() => resetStore())

  it('no crea tarjetas si el tablero o la columna no existen', () => {
    expect(state().addCard('board_1', { columnId: 'col_fantasma', title: 'Huérfana' })).toBe('')
    expect(state().addCard('board_fantasma', { columnId: 'col_todo', title: 'Huérfana' })).toBe('')

    expect(board().cards).toHaveLength(4)
    expect(state().past).toHaveLength(0)
  })

  it('no añade columnas ni etiquetas a tableros inexistentes', () => {
    expect(state().addColumn('board_fantasma', 'Nueva')).toBe('')
    expect(state().createTag('board_fantasma', { name: 'Backend', color: 'blue' })).toBe('')
    expect(state().boards).toHaveLength(1)
    expect(state().past).toHaveLength(0)
  })

  it('no duplica tarjetas inexistentes', () => {
    expect(state().duplicateCard('board_1', 'card_fantasma')).toBe('')
    expect(board().cards).toHaveLength(4)
    expect(state().past).toHaveLength(0)
  })

  it('mover una tarjeta a una columna inexistente no la pierde ni registra historial', () => {
    const before = JSON.stringify(board())

    state().moveCard('board_1', 'card_design', 'col_fantasma', 0)

    expect(JSON.stringify(board())).toBe(before)
    expect(card('card_design')).toMatchObject({ columnId: 'col_todo', order: 0 })
    expect(state().past).toHaveLength(0)
  })

  it('mover a una columna vacía coloca la tarjeta en el índice 0', () => {
    resetStore([
      makeBoard({
        cards: makeBoard().cards.filter((c) => c.columnId !== 'col_done'),
      }),
    ])

    state().moveCard('board_1', 'card_design', 'col_done', 0)

    expect(card('card_design')).toMatchObject({ columnId: 'col_done', order: 0 })
    expect(board().cards.filter((c) => c.columnId === 'col_done').map((c) => c.id)).toEqual(['card_design'])
  })

  it('eliminar una columna con destino igual a sí misma o inexistente envía sus tarjetas a la papelera', () => {
    state().deleteColumn('board_1', 'col_todo', { moveCardsTo: 'col_todo' })

    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done'])
    // Ninguna tarjeta activa queda apuntando a una columna que ya no existe
    for (const item of board().cards.filter((c) => c.deletedAt === null)) {
      expect(board().columns.some((c) => c.id === item.columnId)).toBe(true)
    }
    expect(card('card_design')).toMatchObject({ deletedAt: expect.any(String), columnId: 'col_doing' })
    expect(card('card_fix')).toMatchObject({ deletedAt: expect.any(String), columnId: 'col_doing' })

    // Se pueden recuperar desde la papelera
    state().restoreCard('board_1', 'card_design')
    expect(card('card_design')).toMatchObject({ deletedAt: null, columnId: 'col_doing' })

    state().deleteColumn('board_1', 'col_doing', { moveCardsTo: 'col_fantasma' })
    expect(board().columns.map((c) => c.id)).toEqual(['col_done'])
    expect(card('card_design')?.deletedAt).not.toBeNull()
    expect(card('card_api')?.deletedAt).not.toBeNull()
  })

  it('eliminar una columna moviendo sus tarjetas las añade al final del destino en orden', () => {
    state().deleteColumn('board_1', 'col_todo', { moveCardsTo: 'col_done' })

    const done = board()
      .cards.filter((c) => c.columnId === 'col_done')
      .sort((a, b) => a.order - b.order)
    expect(done.map((c) => c.id)).toEqual(['card_release', 'card_design', 'card_fix'])
    expect(done.map((c) => c.order)).toEqual([0, 1, 2])
    expect(board().cards.every((c) => c.deletedAt === null)).toBe(true)
  })

  it('no registra pasos con acciones que no cambian nada', () => {
    state().trashCard('board_1', 'card_fantasma')
    state().trashCard('board_1', 'card_design')
    expect(state().past).toHaveLength(1)
    // Enviar dos veces a la papelera no vuelve a cambiarla ni a crear historial
    const firstDeletedAt = card('card_design')?.deletedAt
    state().trashCard('board_1', 'card_design')
    expect(card('card_design')?.deletedAt).toBe(firstDeletedAt)
    expect(state().past).toHaveLength(1)

    state().restoreCard('board_1', 'card_design')
    expect(state().past).toHaveLength(2)
    // Restaurar una tarjeta que ya está activa no hace nada
    const restoredAt = card('card_design')?.updatedAt
    state().restoreCard('board_1', 'card_design')
    state().restoreCard('board_1', 'card_fantasma')
    expect(card('card_design')?.updatedAt).toBe(restoredAt)
    expect(state().past).toHaveLength(2)

    state().deleteCardPermanently('board_1', 'card_fantasma')
    state().deleteTag('board_1', 'tag_fantasma')
    state().updateTag('board_1', 'tag_fantasma', { name: 'Nada' })
    state().updateColumn('board_1', 'col_fantasma', { title: 'Nada' })
    state().archiveCard('board_1', 'card_fix', false)
    state().updateCard('board_1', 'card_fix', { title: 'Corregir el error de login' })
    state().updateColumn('board_1', 'col_todo', { title: 'Pendientes', color: 'slate' })
    state().updateBoard('board_1', { name: 'Tablero de prueba' })
    state().updateTag('board_1', 'tag_bug', { name: 'Bug' })
    expect(state().past).toHaveLength(2)
  })

  it('vaciar una papelera sin tarjetas no registra historial', () => {
    state().emptyTrash('board_1')
    expect(state().past).toHaveLength(0)
  })

  it('vacía la papelera de todos los tableros en un único paso y se puede deshacer', () => {
    const second = state().createBoard('blank', 'Otro tablero')
    const column = state().boards.find((b) => b.id === second)!.columns[0]
    const extraId = state().addCard(second, { columnId: column.id, title: 'En papelera' })
    state().trashCard(second, extraId)
    state().trashCard('board_1', 'card_fix')
    const pastBefore = state().past.length

    state().emptyTrashAll()

    expect(state().past).toHaveLength(pastBefore + 1)
    expect(state().boards.flatMap((b) => b.cards).every((c) => c.deletedAt === null)).toBe(true)
    expect(card('card_fix')).toBeUndefined()
    expect(state().boards.find((b) => b.id === second)?.cards).toEqual([])

    state().undo()
    expect(card('card_fix')?.deletedAt).not.toBeNull()
    expect(state().boards.find((b) => b.id === second)?.cards).toHaveLength(1)

    // Sin nada en la papelera, no hace nada
    state().redo()
    const pastAfterRedo = state().past.length
    state().emptyTrashAll()
    expect(state().past).toHaveLength(pastAfterRedo)
  })

  it('eliminar una etiqueta inexistente no altera las tarjetas', () => {
    const before = JSON.stringify(board())
    state().deleteTag('board_1', 'tag_fantasma')
    expect(JSON.stringify(board())).toBe(before)
    expect(state().past).toHaveLength(0)
  })

  it('eliminar una etiqueta la quita solo de las tarjetas que la usan', () => {
    const untouched = card('card_design')
    state().deleteTag('board_1', 'tag_bug')

    expect(board().tags.map((t) => t.id)).toEqual(['tag_frontend'])
    expect(card('card_fix')?.tagIds).toEqual([])
    expect(card('card_design')).toBe(untouched)
  })
})

describe('useKanbanStore · archivo, papelera y reordenamiento', () => {
  beforeEach(() => resetStore())

  it('soltar una tarjeta en la posición que ya ocupa no registra historial', () => {
    state().moveCard('board_1', 'card_design', 'col_todo', 0)
    state().moveCard('board_1', 'card_fix', 'col_todo', 1)
    state().moveCard('board_1', 'card_release', 'col_done', 0)

    expect(state().past).toHaveLength(0)
  })

  it('mover al final de la columna admite índices mayores que el número de tarjetas', () => {
    state().moveCard('board_1', 'card_design', 'col_doing', Number.MAX_SAFE_INTEGER)

    const doing = board().cards.filter((c) => c.columnId === 'col_doing').sort((a, b) => a.order - b.order)
    expect(doing.map((c) => c.id)).toEqual(['card_api', 'card_design'])
    expect(doing.map((c) => c.order)).toEqual([0, 1])
  })

  it('reordenar columnas fuera de rango o consigo misma no hace nada', () => {
    state().moveColumn('board_1', 'col_todo', 0)
    state().moveColumn('board_1', 'col_fantasma', 1)
    expect(state().past).toHaveLength(0)

    state().moveColumn('board_1', 'col_todo', 99)
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done', 'col_todo'])
    expect(board().columns.map((c) => c.order)).toEqual([0, 1, 2])

    state().moveColumn('board_1', 'col_todo', -3)
    expect(board().columns.map((c) => c.id)).toEqual(['col_todo', 'col_doing', 'col_done'])
  })

  it('deshacer restaura la columna eliminada con sus tarjetas en su sitio', () => {
    const before = JSON.stringify(board())
    state().deleteColumn('board_1', 'col_todo', { moveCardsTo: 'col_done' })
    expect(board().columns.map((c) => c.id)).toEqual(['col_doing', 'col_done'])

    state().undo()
    expect(JSON.stringify(board())).toBe(before)
  })

  it('deshacer y rehacer respetan el tablero que estaba activo en cada paso', () => {
    const second = state().createBoard('blank', 'Segundo')
    const column = state().boards.find((b) => b.id === second)!.columns[0]
    state().addCard(second, { columnId: column.id, title: 'En segundo' })
    state().setActiveBoard('board_1')
    state().addCard('board_1', { columnId: 'col_todo', title: 'En primero' })

    const secondCards = () => state().boards.find((b) => b.id === second)?.cards.map((c) => c.title) ?? []
    const firstCards = () => state().boards.find((b) => b.id === 'board_1')?.cards.map((c) => c.title) ?? []

    // Deshacer el último cambio devuelve el tablero que estaba activo al hacerlo
    state().undo()
    expect(state().activeBoardId).toBe('board_1')
    expect(firstCards()).not.toContain('En primero')
    expect(secondCards()).toEqual(['En segundo'])

    state().undo()
    expect(state().activeBoardId).toBe(second)
    expect(secondCards()).toEqual([])
    expect(firstCards()).not.toContain('En primero')

    state().redo()
    expect(state().activeBoardId).toBe('board_1')
    expect(firstCards()).not.toContain('En primero')
    expect(secondCards()).toEqual(['En segundo'])

    state().redo()
    expect(state().activeBoardId).toBe('board_1')
    expect(firstCards()).toContain('En primero')
  })

  it('rehacer limita también el futuro a 50 pasos', () => {
    for (let i = 1; i <= 55; i += 1) state().updateCard('board_1', 'card_design', { title: `Versión ${i}` })
    for (let i = 0; i < HISTORY_LIMIT; i += 1) state().undo()

    expect(state().future).toHaveLength(HISTORY_LIMIT)
    expect(state().past).toHaveLength(0)
    // Se ha conservado el estado más antiguo alcanzable
    expect(card('card_design')?.title).toBe('Versión 5')

    for (let i = 0; i < HISTORY_LIMIT; i += 1) state().redo()
    expect(state().future).toHaveLength(0)
    expect(card('card_design')?.title).toBe('Versión 55')
  })
})

describe('useKanbanStore · creación rápida y notificaciones', () => {
  beforeEach(() => resetStore())

  it('createQuickCard crea la tarjeta en la primera columna por orden y abre su panel', () => {
    resetStore([
      makeBoard({
        // Desordenadas a propósito: manda el campo `order`, no la posición en el array
        columns: [
          { id: 'col_doing', title: 'En curso', color: 'blue', order: 1, wipLimit: 2 },
          { id: 'col_todo', title: 'Pendientes', color: 'slate', order: 0, wipLimit: null },
        ],
      }),
    ])

    const id = state().createQuickCard()

    expect(id).not.toBe('')
    expect(card(id)).toMatchObject({ columnId: 'col_todo', title: 'Nueva tarjeta', order: 2 })
    expect(state().activeCardId).toBe(id)
    expect(state().focusCardTitle).toBe(true)
    expect(state().past).toHaveLength(1)

    // El foco del título solo se consume una vez
    expect(state().consumeTitleFocus()).toBe(true)
    expect(state().consumeTitleFocus()).toBe(false)
    // Abrir otra tarjeta a mano no debe robar el foco al título
    state().openCard('card_fix')
    expect(state().focusCardTitle).toBe(false)
  })

  it('createQuickCard no hace nada si el tablero no tiene columnas', () => {
    resetStore([makeBoard({ columns: [] })])

    expect(state().createQuickCard()).toBe('')
    expect(state().activeCardId).toBeNull()
    expect(state().past).toHaveLength(0)
  })

  it('notify acumula como máximo tres avisos y dismissToast quita el indicado', () => {
    vi.useFakeTimers()
    try {
      state().notify('Uno')
      state().notify('Dos', 'info')
      state().notify('Tres', 'error')
      state().notify('Cuatro')

      expect(state().toasts.map((t) => t.message)).toEqual(['Dos', 'Tres', 'Cuatro'])
      expect(state().toasts[0]).toMatchObject({ kind: 'info' })

      const last = state().toasts[state().toasts.length - 1]
      state().dismissToast(last.id)
      expect(state().toasts.map((t) => t.message)).toEqual(['Dos', 'Tres'])

      // Los avisos desaparecen solos pasados unos segundos
      vi.advanceTimersByTime(4000)
      expect(state().toasts).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})
