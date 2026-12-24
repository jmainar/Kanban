import { describe, expect, it } from 'vitest'
import type { Board } from '../types/kanban'
import { boardSchema, parseImportJson } from './schemas'
import { buildExportPayload, mergeBoards, regenerateBoardIds, serializeExport } from './importExport'
import { makeBoard, resetStore } from '../test/fixtures'
import { useKanbanStore } from '../store/useKanbanStore'

const board = makeBoard()

function validFile(boards: Board[] = [board]): string {
  return serializeExport(buildExportPayload({ kind: 'backup', boards }))
}

describe('parseImportJson · validación con Zod', () => {
  it('acepta un archivo exportado por la aplicación', () => {
    const result = parseImportJson(validFile())

    expect(result).toMatchObject({ ok: true, source: 'file' })
    expect(result.ok && result.boards[0].name).toBe('Tablero de prueba')
  })

  it('acepta un tablero suelto y una lista de tableros', () => {
    expect(parseImportJson(JSON.stringify(board))).toMatchObject({ ok: true, source: 'board' })
    expect(parseImportJson(JSON.stringify([board]))).toMatchObject({ ok: true, source: 'collection', boards: [board] })
  })

  it('rechaza un JSON mal formado con un mensaje claro', () => {
    const result = parseImportJson('{ "name": ')

    expect(result.ok).toBe(false)
    expect(result.ok ? [] : result.errors[0]).toBe('El archivo no es un JSON válido.')
  })

  it('rechaza un formato no reconocido', () => {
    const result = parseImportJson(JSON.stringify({ hello: 'world' }))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors[0]).toMatch(/Formato no reconocido/)
  })

  it('rechaza campos desconocidos, tipos incorrectos y prioridades no válidas', () => {
    const result = parseImportJson(
      JSON.stringify({
        app: 'kanban-personal',
        version: 1,
        exportedAt: '2026-01-10T10:00:00.000Z',
        kind: 'backup',
        boards: [{ ...board, color: 'blue', cards: [{ ...board.cards[0], priority: 'mega', dueDate: '15 de enero' }] }],
      }),
    )

    expect(result.ok).toBe(false)
    const errors = result.ok ? [] : result.errors
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Archivo › Tableros › nº 1: campos no permitidos: color/),
        expect.stringMatching(/Archivo › Tableros › nº 1 › tarjetas › nº 1 › prioridad: valor no permitido\. Opciones: low, medium, high, urgent/),
        expect.stringMatching(/tarjetas › nº 1 › fecha límite: Se esperaba una fecha con formato AAAA-MM-DD/),
      ]),
    )
    expect(errors.length).toBeLessThanOrEqual(12)
  })

  it('rechaza una lista vacía y tarjetas huérfanas', () => {
    const empty = parseImportJson('[]')
    expect(empty.ok).toBe(false)

    const orphan = parseImportJson(JSON.stringify({ ...board, columns: [] }))
    expect(orphan.ok).toBe(false)
    expect(orphan.ok ? [] : orphan.errors.join('\n')).toMatch(/pertenece a una columna que no existe/)

    const badTag = boardSchema.safeParse({
      ...board,
      cards: [{ ...board.cards[1], tagIds: ['tag_desconocida'] }],
    })
    expect(badTag.success).toBe(false)
  })
})

describe('mergeBoards', () => {
  it('conserva los tableros existentes y añade los importados sin cambios', () => {
    const incoming = { ...regenerateBoardIds(makeBoard({ name: 'Otro tablero' })), id: 'board_2' }
    const result = mergeBoards([board], [incoming])

    expect(result.map((b) => b.id)).toEqual(['board_1', 'board_2'])
    expect(result[1].cards[0].id).toBe(incoming.cards[0].id)
    expect(result[0]).toBe(board)
  })

  it('distingue los nombres repetidos', () => {
    const result = mergeBoards([board], [makeBoard({ id: 'board_2' })])
    expect(result[1].name).toBe('Tablero de prueba (importado)')
  })

  it('regenera todos los identificadores cuando hay colisión, manteniendo las referencias', () => {
    const result = mergeBoards([board], [makeBoard()])
    const imported = result[1]

    expect(imported.id).not.toBe('board_1')
    expect(imported.columns.map((c) => c.id)).not.toEqual(board.columns.map((c) => c.id))
    expect(imported.name).toBe('Tablero de prueba (importado)')

    const columnIds = new Set(imported.columns.map((c) => c.id))
    const tagIds = new Set(imported.tags.map((t) => t.id))
    const cardIds = new Set(imported.cards.map((c) => c.id))
    for (const card of imported.cards) {
      expect(columnIds.has(card.columnId)).toBe(true)
      card.tagIds.forEach((id) => expect(tagIds.has(id)).toBe(true))
      for (const subtask of card.subtasks) expect(subtask.id).not.toMatch(/^sub_/)
    }
    // Ningún identificador nuevo coincide con uno existente
    const existing = new Set([
      board.id,
      ...board.columns.map((c) => c.id),
      ...board.tags.map((t) => t.id),
      ...board.cards.map((c) => c.id),
    ])
    for (const id of [imported.id, ...columnIds, ...tagIds, ...cardIds]) {
      expect(existing.has(id)).toBe(false)
    }
    expect(imported.cards[0].subtasks[0].completed).toBe(true)
  })

  it('regenerateBoardIds no modifica el tablero original', () => {
    const copy = regenerateBoardIds(board)
    expect(copy.cards[0].id).not.toBe(board.cards[0].id)
    expect(board.cards[0].id).toBe('card_design')
  })

  it('regenera ids también cuando solo colisiona un id interno (no el del tablero)', () => {
    const incoming = makeBoard({ id: 'board_nuevo', name: 'Otro' })
    const result = mergeBoards([board], [incoming])
    const imported = result[1]

    expect(imported.id).not.toBe('board_nuevo')
    expect(imported.name).toBe('Otro')
    expect(imported.cards.map((c) => c.id)).not.toEqual(incoming.cards.map((c) => c.id))
    expect(imported.cards.every((c) => c.id !== 'card_design')).toBe(true)
    expect(boardSchema.safeParse(imported).success).toBe(true)
    // El tablero existente no se toca
    expect(result[0]).toBe(board)
  })

  it('fusiona varios tableros sin repetir ids ni nombres entre ellos', () => {
    const incoming = [
      makeBoard({ name: 'Proyecto A' }),
      makeBoard({ name: 'Proyecto B' }),
      makeBoard({ id: 'board_x', name: 'Tablero de prueba' }), // nombre repetido, ids nuevos
      makeBoard({ id: 'board_y', name: 'Proyecto C' }), // ids repetidos, nombre nuevo
    ]
    const result = mergeBoards([board], incoming)

    expect(result).toHaveLength(5)
    const everyId = result.flatMap((b) => [
      b.id,
      ...b.columns.map((c) => c.id),
      ...b.tags.map((t) => t.id),
      ...b.cards.flatMap((c) => [c.id, ...c.subtasks.map((s) => s.id)]),
    ])
    expect(new Set(everyId).size).toBe(everyId.length)
    expect(new Set(result.map((b) => b.name)).size).toBe(5)
    expect(result[3].name).toBe('Tablero de prueba (importado)')
    // Aunque el nombre no choca, sus ids internos sí: se regeneran
    expect(result[4].name).toBe('Proyecto C')
    expect(result[4].id).not.toBe('board_y')
    expect(result.every((b) => boardSchema.safeParse(b).success)).toBe(true)
  })
})

describe('importación en el store', () => {
  it('fusionar añade los tableros y se puede deshacer', () => {
    resetStore([board])
    const before = useKanbanStore.getState().boards
    const result = parseImportJson(validFile([makeBoard({ id: 'board_9', name: 'Importado' })]))
    if (!result.ok) throw new Error(result.errors.join('\n'))

    useKanbanStore.getState().mergeImportedBoards(result.boards)

    const state = useKanbanStore.getState()
    expect(state.boards.map((b) => b.name)).toEqual(['Tablero de prueba', 'Importado'])
    expect(state.activeBoardId).toBe('board_1')

    state.undo()
    expect(useKanbanStore.getState().boards).toEqual(before)
  })

  it('reemplazar deja solo los tableros importados', () => {
    resetStore()
    const imported: Board[] = [makeBoard({ id: 'board_a', name: 'A' }), makeBoard({ id: 'board_b', name: 'B' })]

    useKanbanStore.getState().replaceBoards(imported)

    const state = useKanbanStore.getState()
    expect(state.boards.map((b) => b.name)).toEqual(['A', 'B'])
    expect(state.activeBoardId).toBe('board_a')

    state.undo()
    expect(useKanbanStore.getState().boards[0].name).toBe('Tablero de prueba')

    // Rehacer vuelve a aplicar el reemplazo
    useKanbanStore.getState().redo()
    expect(useKanbanStore.getState().boards.map((b) => b.id)).toEqual(['board_a', 'board_b'])
    expect(useKanbanStore.getState().activeBoardId).toBe('board_a')
  })

  it('fusionar con colisión de ids regenera el tablero importado y conserva ambos válidos', () => {
    resetStore([board])
    const result = parseImportJson(validFile([makeBoard({ name: 'Tablero de prueba' })]))
    if (!result.ok) throw new Error(result.errors.join('\n'))

    useKanbanStore.getState().mergeImportedBoards(result.boards)

    const state = useKanbanStore.getState()
    expect(state.boards).toHaveLength(2)
    expect(state.boards[0].id).toBe('board_1')
    const imported = state.boards[1]
    expect(imported.id).not.toBe('board_1')
    expect(imported.name).toBe('Tablero de prueba (importado)')
    expect(imported.cards.map((c) => c.id)).not.toContain('card_design')
    expect(imported.columns.map((c) => c.id)).not.toContain('col_todo')
    expect(boardSchema.safeParse(imported).success).toBe(true)
  })
})

describe('parseImportJson · validación estricta adicional', () => {
  const clone = (): Board => JSON.parse(JSON.stringify(board)) as Board

  it('rechaza fechas que no existen en el calendario', () => {
    const bad = clone()
    bad.cards[0].dueDate = '2026-02-30'
    const result = parseImportJson(JSON.stringify(bad))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors.join('\n')).toMatch(/fecha límite: La fecha no existe en el calendario/)
  })

  it('rechaza fechas y horas imposibles en createdAt / updatedAt', () => {
    const result = parseImportJson(JSON.stringify({ ...clone(), createdAt: '2026-13-45T10:00:00.000Z' }))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors.join('\n')).toMatch(/fecha de creación: La fecha y hora no son válidas/)
  })

  it('rechaza un archivo exportado con versión distinta de la esperada', () => {
    const file = JSON.parse(validFile())
    file.version = 2
    const result = parseImportJson(JSON.stringify(file))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors[0]).toMatch(/Archivo › Versión: valor no permitido\. Opciones: 1/)
  })

  it('rechaza campos obligatorios ausentes y tipos incorrectos', () => {
    const missing = clone() as unknown as Record<string, unknown>
    delete missing.name
    const withoutName = parseImportJson(JSON.stringify(missing))
    expect(withoutName.ok).toBe(false)
    expect(withoutName.ok ? '' : withoutName.errors.join('\n')).toMatch(/nombre: tipo incorrecto: se esperaba «string»/)

    const wrongType = parseImportJson(JSON.stringify({ ...clone(), cards: {} }))
    expect(wrongType.ok).toBe(false)
    expect(wrongType.ok ? '' : wrongType.errors.join('\n')).toMatch(/tarjetas: tipo incorrecto/)
  })

  it('rechaza límites WIP no positivos o no enteros y órdenes negativos', () => {
    const bad = clone()
    bad.columns[0].wipLimit = 0
    bad.columns[1].wipLimit = 1.5
    bad.columns[2].order = -1
    const result = parseImportJson(JSON.stringify(bad))

    expect(result.ok).toBe(false)
    const text = result.ok ? '' : result.errors.join('\n')
    expect(text).toMatch(/límite WIP/)
    expect(text).toMatch(/orden/)
  })

  it('rechaza ids de columna y de etiqueta duplicados', () => {
    const dupColumns = clone()
    dupColumns.columns[1].id = 'col_todo'
    const columnsResult = parseImportJson(JSON.stringify(dupColumns))
    expect(columnsResult.ok).toBe(false)
    expect(columnsResult.ok ? '' : columnsResult.errors.join('\n')).toMatch(/id de columna «col_todo» está duplicado/)

    const dupTags = clone()
    dupTags.tags[1].id = 'tag_frontend'
    const tagsResult = parseImportJson(JSON.stringify(dupTags))
    expect(tagsResult.ok).toBe(false)
    expect(tagsResult.ok ? '' : tagsResult.errors.join('\n')).toMatch(/id de etiqueta «tag_frontend» está duplicado/)
  })

  it('rechaza etiquetas con el mismo nombre ignorando mayúsculas y espacios', () => {
    const bad = clone()
    bad.tags[1].name = '  frontend '
    const result = parseImportJson(JSON.stringify(bad))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors.join('\n')).toMatch(/etiquetas duplicadas con el nombre/)
  })

  it('rechaza una tarjeta activa que apunta a una columna inexistente', () => {
    const bad = clone()
    bad.cards[0].columnId = 'col_fantasma'
    const result = parseImportJson(JSON.stringify(bad))

    expect(result.ok).toBe(false)
    expect(result.ok ? '' : result.errors.join('\n')).toMatch(/pertenece a una columna que no existe/)
  })

  it('acepta (y deja restaurar) tarjetas en la papelera de una columna eliminada', () => {
    const single = makeBoard({ columns: [makeBoard().columns[0]], cards: [makeBoard().cards[0]] })
    resetStore([single])

    useKanbanStore.getState().deleteColumn('board_1', 'col_todo', { trashCards: true })
    const trashed = useKanbanStore.getState().boards[0]
    expect(trashed.columns).toHaveLength(0)
    expect(trashed.cards[0].deletedAt).not.toBeNull()

    // El tablero exportado en este estado sigue siendo válido al reimportarlo
    const exported = parseImportJson(serializeExport(buildExportPayload({ kind: 'board', boards: [trashed] })))
    expect(exported.ok).toBe(true)

    // Sin columnas no se puede restaurar; al crear una, la tarjeta vuelve a ella
    useKanbanStore.getState().restoreCard('board_1', 'card_design')
    expect(useKanbanStore.getState().boards[0].cards[0].deletedAt).not.toBeNull()

    const columnId = useKanbanStore.getState().addColumn('board_1', 'Nueva')
    expect(columnId).not.toBe('')
    useKanbanStore.getState().restoreCard('board_1', 'card_design')
    expect(useKanbanStore.getState().boards[0].cards[0]).toMatchObject({ deletedAt: null, columnId })
  })
})

describe('archivo de exportación', () => {
  it('incluye metadatos, fecha ISO y los tableros indicados', () => {
    const payload = buildExportPayload({ kind: 'backup', boards: [board] })

    expect(payload).toMatchObject({ app: 'kanban-personal', version: 1, kind: 'backup', boards: [board] })
    expect(Number.isNaN(Date.parse(payload.exportedAt))).toBe(false)
    expect(JSON.parse(serializeExport(payload))).toEqual(payload)
  })

  it('el JSON exportado se vuelve a validar al importarlo', () => {
    const result = parseImportJson(serializeExport(buildExportPayload({ kind: 'board', boards: [board] })))

    expect(result).toMatchObject({ ok: true, source: 'file', boards: [board] })
  })
})
