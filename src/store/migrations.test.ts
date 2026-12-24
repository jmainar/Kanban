import { describe, expect, it } from 'vitest'
import { migrations, migratePersistedState, SCHEMA_VERSION } from './migrations'
import { boardSchema } from '../utils/schemas'
import { makeBoard } from '../test/fixtures'

describe('migraciones del estado persistido', () => {
  it('está en la versión 1', () => {
    expect(SCHEMA_VERSION).toBe(1)
  })

  it('no modifica un estado que ya está en la versión actual', () => {
    const current = { schemaVersion: 1, boards: [makeBoard()], ui: { theme: 'light' } }
    expect(migratePersistedState(current, 1)).toBe(current)
  })

  it('migra de la versión 0 a la 1: añade archivado, papelera y tema por defecto', () => {
    const oldBoard = makeBoard()
    const legacy = {
      boards: [
        {
          ...oldBoard,
          cards: oldBoard.cards.map((card) => ({
            id: card.id,
            columnId: card.columnId,
            order: card.order,
            title: card.title,
            description: card.description,
            priority: card.priority,
            tagIds: card.tagIds,
            dueDate: card.dueDate,
            subtasks: card.subtasks,
            createdAt: card.createdAt,
            updatedAt: card.updatedAt,
          })),
        },
      ],
      activeBoardId: 'board_1',
      ui: { view: 'list' },
    }

    const migrated = migratePersistedState(legacy, 0) as ReturnType<typeof migratePersistedState> & {
      schemaVersion: number
      boards: typeof legacy.boards
      ui: Record<string, unknown>
    }

    expect(migrated.schemaVersion).toBe(1)
    expect(migrated.boards[0].cards[0]).toMatchObject({ archived: false, deletedAt: null })
    expect(migrated.boards[0].cards[0].title).toBe('Diseñar la portada')
    expect(migrated.ui).toEqual({ view: 'list', theme: 'dark' })
    // El resultado migra al esquema actual
    expect(boardSchema.safeParse(migrated.boards[0]).success).toBe(true)
  })

  it('respeta los valores que ya venían en los datos antiguos', () => {
    const migrated = migratePersistedState({ boards: [{ cards: [{ archived: true }] }], ui: { theme: 'light' } }, 0) as {
      boards: { cards: { archived: boolean; deletedAt: null }[] }[]
      ui: { theme: string }
    }
    expect(migrated.boards[0].cards[0].archived).toBe(true)
    expect(migrated.ui.theme).toBe('light')
  })

  it('avisa si falta una migración intermedia', () => {
    const original = migrations[0]
    delete migrations[0]
    try {
      expect(() => migratePersistedState({ boards: [] }, 0)).toThrow(/No existe una migración/)
    } finally {
      migrations[0] = original
    }
  })
})
