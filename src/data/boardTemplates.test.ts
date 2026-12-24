import { describe, expect, it } from 'vitest'
import { BOARD_TEMPLATES, createSeedBoard, instantiateTemplate } from './boardTemplates'
import { boardSchema } from '../utils/schemas'
import { isoDatePlusDays } from '../utils/ids'

describe('createSeedBoard', () => {
  it('crea un tablero de ejemplo en español, editable y válido', () => {
    const board = createSeedBoard()

    expect(board.name).toBe('Mi tablero')
    expect(boardSchema.safeParse(board).success).toBe(true)
    expect(board.columns.map((c) => c.title)).toEqual(['Pendientes', 'En curso', 'En revisión', 'Hecho'])
    expect(board.tags.map((t) => t.name)).toEqual(['Hogar', 'Trabajo', 'Salud', 'Finanzas', 'Aprendizaje'])
  })

  it('incluye prioridades, fechas límite relativas a hoy, subtareas y descripciones Markdown', () => {
    const board = createSeedBoard()

    expect(new Set(board.cards.map((c) => c.priority))).toEqual(new Set(['low', 'medium', 'high']))
    expect(board.cards.some((c) => c.dueDate === isoDatePlusDays(0))).toBe(true)
    expect(board.cards.some((c) => c.dueDate === isoDatePlusDays(-2))).toBe(true)
    expect(board.cards.some((c) => c.dueDate === isoDatePlusDays(14))).toBe(true)

    const withSubtasks = board.cards.filter((c) => c.subtasks.length > 0)
    expect(withSubtasks.length).toBeGreaterThan(5)
    expect(withSubtasks.some((c) => c.subtasks.every((s) => s.completed))).toBe(true)

    const migration = board.cards.find((c) => c.title.startsWith('Migrar la web'))
    expect(migration?.description).toContain('## Plan')
    expect(migration?.description).toContain('- [ ] Publicar en producción')
    expect(board.cards.every((c) => c.archived === false && c.deletedAt === null)).toBe(true)
  })

  it('respeta el límite WIP del ejemplo sin superarlo', () => {
    const board = createSeedBoard()
    const inProgress = board.columns.find((c) => c.title === 'En curso')

    expect(inProgress?.wipLimit).toBe(3)
    expect(board.cards.filter((c) => c.columnId === inProgress?.id)).toHaveLength(3)
  })

  it('genera identificadores únicos en cada llamada', () => {
    const first = createSeedBoard()
    const second = createSeedBoard()

    expect(first.id).not.toBe(second.id)
    expect(first.cards.map((c) => c.id).some((id) => second.cards.some((c) => c.id === id))).toBe(false)
  })
})

describe('instantiateTemplate', () => {
  it('ofrece las cuatro plantillas: Personal, Desarrollo de Software, Sprint Ágil y En blanco', () => {
    expect(BOARD_TEMPLATES.map((t) => t.name)).toEqual(['Personal', 'Desarrollo de Software', 'Sprint Ágil', 'En blanco'])
  })

  it('genera tableros válidos con referencias internas correctas', () => {
    for (const template of BOARD_TEMPLATES) {
      const board = instantiateTemplate(template.id, `Mi ${template.name}`)

      expect(boardSchema.safeParse(board).success).toBe(true)
      expect(board.name).toBe(`Mi ${template.name}`)
      expect(board.columns).toHaveLength(template.columns.length)
      for (const card of board.cards) {
        expect(board.columns.some((c) => c.id === card.columnId)).toBe(true)
        for (const tagId of card.tagIds) expect(board.tags.some((t) => t.id === tagId)).toBe(true)
      }
    }
  })

  it('usa el nombre de la plantilla si no se indica ninguno', () => {
    expect(instantiateTemplate('sprint', '   ').name).toBe('Sprint Ágil')
  })
})
