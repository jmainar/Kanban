import { describe, expect, it } from 'vitest'
import type { ListSort } from '../types/kanban'
import {
  EMPTY_FILTERS,
  activeFiltersCount,
  dueStatus,
  formatDueDate,
  matchesFilters,
  sortCards,
  subtaskProgress,
  upcomingWeekend,
} from './filters'
import { makeBoard } from '../test/fixtures'

const board = makeBoard()
const cards = Object.fromEntries(board.cards.map((card) => [card.id, card]))
const NOW = new Date('2026-01-10T12:00:00')

function visible(filters: Partial<typeof EMPTY_FILTERS> = {}, search = ''): string[] {
  return board.cards
    .filter((card) => matchesFilters(card, { ...EMPTY_FILTERS, tagIds: [], priorities: [], ...filters }, { search, tags: board.tags, now: NOW }))
    .map((card) => card.id)
}

describe('matchesFilters', () => {
  it('sin filtros ni búsqueda muestra todas las tarjetas', () => {
    expect(visible()).toEqual(['card_design', 'card_fix', 'card_api', 'card_release'])
    expect(activeFiltersCount({ ...EMPTY_FILTERS, tagIds: [], priorities: [] })).toBe(0)
  })

  it('filtra por etiqueta (coincide con cualquiera de las seleccionadas)', () => {
    expect(visible({ tagIds: ['tag_frontend'] })).toEqual(['card_design'])
    expect(visible({ tagIds: ['tag_frontend', 'tag_bug'] })).toEqual(['card_design', 'card_fix'])
  })

  it('filtra por prioridad', () => {
    expect(visible({ priorities: ['urgent'] })).toEqual(['card_fix'])
    expect(visible({ priorities: ['low', 'medium'] })).toEqual(['card_design', 'card_api', 'card_release'])
  })

  it('filtra por vencimiento', () => {
    expect(visible({ due: 'none' })).toEqual(['card_design', 'card_fix', 'card_release'])
    expect(visible({ due: 'today' })).toEqual([])
    expect(visible({ due: 'week' })).toEqual(['card_api'])

    const overdue = { ...cards.card_fix, dueDate: '2026-01-08' }
    expect(matchesFilters(overdue, { ...EMPTY_FILTERS, tagIds: [], priorities: [], due: 'overdue' }, { now: NOW })).toBe(true)
    expect(matchesFilters(overdue, { ...EMPTY_FILTERS, tagIds: [], priorities: [], due: 'today' }, { now: NOW })).toBe(false)
    expect(visible({ due: 'overdue' })).toEqual([])
  })

  it('clasifica las fechas límite', () => {
    expect(dueStatus(null, NOW)).toBe('none')
    expect(dueStatus('2026-01-08', NOW)).toBe('overdue')
    expect(dueStatus('2026-01-10', NOW)).toBe('today')
    expect(dueStatus('2026-01-12', NOW)).toBe('soon')
    expect(dueStatus('2026-02-01', NOW)).toBe('later')
  })

  it('filtra por subtareas', () => {
    expect(visible({ subtasks: 'with' })).toEqual(['card_design'])
    expect(visible({ subtasks: 'without' })).toEqual(['card_fix', 'card_api', 'card_release'])
    expect(visible({ subtasks: 'incomplete' })).toEqual(['card_design'])

    const done = { ...cards.card_design, subtasks: cards.card_design.subtasks.map((s) => ({ ...s, completed: true })) }
    expect(matchesFilters(done, { ...EMPTY_FILTERS, tagIds: [], priorities: [], subtasks: 'complete' }, { now: NOW })).toBe(true)
    expect(matchesFilters(cards.card_release, { ...EMPTY_FILTERS, tagIds: [], priorities: [], subtasks: 'complete' }, { now: NOW })).toBe(false)
  })

  it('combina filtros con Y y busca sin distinguir mayúsculas ni acentos', () => {
    expect(visible({ tagIds: ['tag_frontend'], subtasks: 'with' })).toEqual(['card_design'])
    expect(visible({ tagIds: ['tag_frontend'], priorities: ['urgent'] })).toEqual([])

    expect(visible({}, 'DISEÑAR')).toEqual(['card_design'])
    expect(visible({}, 'documentar')).toEqual(['card_api'])
    expect(visible({}, 'bug')).toEqual(['card_fix']) // coincide con el nombre de la etiqueta
    expect(visible({}, 'revisión')).toEqual(['card_design']) // coincide con una subtarea
    expect(visible({}, 'inexistente')).toEqual([])
  })

  it('cuenta los grupos de filtros activos', () => {
    expect(activeFiltersCount({ ...EMPTY_FILTERS, tagIds: ['a'], priorities: [], due: 'none' })).toBe(2)
  })
})

describe('sortCards', () => {
  const byId = (sort: ListSort) => sortCards(board.cards, sort, board.columns).map((card) => card.id)

  it('ordena por título', () => {
    expect(byId({ key: 'title', direction: 'asc' })).toEqual(['card_fix', 'card_design', 'card_api', 'card_release'])
    expect(byId({ key: 'title', direction: 'desc' })).toEqual(['card_release', 'card_api', 'card_design', 'card_fix'])
  })

  it('ordena por el orden de las columnas', () => {
    expect(byId({ key: 'column', direction: 'asc' })).toEqual(['card_design', 'card_fix', 'card_api', 'card_release'])
  })

  it('ordena por prioridad y deja las sin fecha al final', () => {
    expect(byId({ key: 'priority', direction: 'asc' })).toEqual(['card_api', 'card_design', 'card_release', 'card_fix'])
    expect(byId({ key: 'dueDate', direction: 'asc' }).slice(0, 1)).toEqual(['card_api'])
    expect(byId({ key: 'progress', direction: 'desc' }).slice(0, 1)).toEqual(['card_design'])
  })

  it('no modifica el array original al ordenar', () => {
    const original = [...board.cards]
    sortCards(board.cards, { key: 'title', direction: 'desc' }, board.columns)
    expect(board.cards).toEqual(original)
  })
})

describe('fechas', () => {
  it('formatea fechas relativas a hoy', () => {
    expect(formatDueDate('2026-01-10', NOW)).toBe('Hoy')
    expect(formatDueDate('2026-01-11', NOW)).toBe('Mañana')
    expect(formatDueDate('2026-01-09', NOW)).toBe('Ayer')
    expect(formatDueDate('2026-01-25', NOW)).toMatch(/25/)
  })

  it('clasifica el vencimiento con los límites exactos', () => {
    expect(dueStatus('2026-01-09', NOW)).toBe('overdue')
    expect(dueStatus('2026-01-10', NOW)).toBe('today')
    expect(dueStatus('2026-01-11', NOW)).toBe('soon')
    expect(dueStatus('2026-01-13', NOW)).toBe('soon')
    expect(dueStatus('2026-01-14', NOW)).toBe('later')
  })

  it('upcomingWeekend devuelve el sábado de la semana en curso', () => {
    expect(upcomingWeekend(new Date(2026, 0, 7))).toBe('2026-01-10') // miércoles
    expect(upcomingWeekend(new Date(2026, 0, 11))).toBe('2026-01-10') // domingo de esa misma semana
    expect(upcomingWeekend(new Date(2026, 0, 12))).toBe('2026-01-17') // lunes siguiente
  })
})

describe('búsqueda y progreso', () => {
  const noFilters = { ...EMPTY_FILTERS, tagIds: [], priorities: [] }

  it('busca en descripción y subtareas sin distinguir acentos ni mayúsculas', () => {
    expect(matchesFilters(cards.card_design, noFilters, { search: 'MINIMALISTA', now: NOW })).toBe(true)
    expect(matchesFilters(cards.card_design, noFilters, { search: 'revision', now: NOW })).toBe(true)
    expect(matchesFilters(cards.card_design, noFilters, { search: 'revisión', now: NOW })).toBe(true)
    expect(matchesFilters(cards.card_release, noFilters, { search: 'minimalista', now: NOW })).toBe(false)
  })

  it('busca también por nombre de etiqueta si se le pasan las etiquetas del tablero', () => {
    expect(matchesFilters(cards.card_design, noFilters, { search: 'frontend', now: NOW })).toBe(false)
    expect(matchesFilters(cards.card_design, noFilters, { search: 'frontend', tags: board.tags, now: NOW })).toBe(true)
    expect(matchesFilters(cards.card_fix, noFilters, { search: 'bug', tags: board.tags, now: NOW })).toBe(true)
  })

  it('cuenta las subtareas completadas', () => {
    expect(subtaskProgress(cards.card_design)).toEqual({ done: 1, total: 2 })
    expect(subtaskProgress(cards.card_release)).toEqual({ done: 0, total: 0 })
  })

  it('el filtro de vencimiento en la semana incluye hoy y los próximos 7 días', () => {
    const base = { ...cards.card_api, dueDate: '2026-01-10' }
    expect(matchesFilters(base, { ...noFilters, due: 'week' }, { now: NOW })).toBe(true)
    expect(matchesFilters({ ...base, dueDate: '2026-01-17' }, { ...noFilters, due: 'week' }, { now: NOW })).toBe(true)
    expect(matchesFilters({ ...base, dueDate: '2026-01-18' }, { ...noFilters, due: 'week' }, { now: NOW })).toBe(false)
  })
})
