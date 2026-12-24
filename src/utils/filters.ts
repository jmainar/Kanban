import type {
  Card,
  CardFilters,
  Column,
  DueFilter,
  ListSort,
  Priority,
  SubtaskFilter,
} from '../types/kanban'
import { startOfWeek, toISODate } from './ids'
import { normalizeSearch } from './search'

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  urgent: 'Urgente',
}

/** Orden de menor a mayor urgencia. */
export const PRIORITY_RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2, urgent: 3 }
export const PRIORITY_ORDER: Priority[] = ['low', 'medium', 'high', 'urgent']

export const DUE_FILTER_LABELS: Record<DueFilter, string> = {
  all: 'Todas',
  overdue: 'Vencidas',
  today: 'Vencen hoy',
  week: 'Próximos 7 días',
  none: 'Sin fecha',
}

export const SUBTASK_FILTER_LABELS: Record<SubtaskFilter, string> = {
  all: 'Todas',
  incomplete: 'Con subtareas pendientes',
  complete: 'Subtareas completadas',
  with: 'Con subtareas',
  without: 'Sin subtareas',
}

export const EMPTY_FILTERS: CardFilters = {
  tagIds: [],
  priorities: [],
  due: 'all',
  subtasks: 'all',
}

export type DueStatus = 'none' | 'overdue' | 'today' | 'soon' | 'later'

export type WipStatus = 'none' | 'ok' | 'warning' | 'exceeded'

/** Estado de una columna respecto a su límite WIP. */
export function getWipStatus(count: number, wipLimit: number | null): WipStatus {
  if (wipLimit === null) return 'none'
  if (count > wipLimit) return 'exceeded'
  if (count === wipLimit) return 'warning'
  return 'ok'
}

export function subtaskProgress(card: Card): { done: number; total: number } {
  return { done: card.subtasks.filter((s) => s.completed).length, total: card.subtasks.length }
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function dueStatus(dueDate: string | null, now: Date = new Date()): DueStatus {
  if (!dueDate) return 'none'
  const today = startOfDay(now)
  const due = startOfDay(parseISODate(dueDate))
  const diffDays = Math.round((due - today) / 86_400_000)
  if (diffDays < 0) return 'overdue'
  if (diffDays === 0) return 'today'
  if (diffDays <= 3) return 'soon'
  return 'later'
}

const LONG_DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
const SHORT_DATE = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })

/** Fecha legible: «Hoy», «Mañana», «Ayer» o «24 dic». */
export function formatDueDate(dueDate: string, now: Date = new Date()): string {
  const today = startOfDay(now)
  const due = startOfDay(parseISODate(dueDate))
  const diffDays = Math.round((due - today) / 86_400_000)
  if (diffDays === 0) return 'Hoy'
  if (diffDays === 1) return 'Mañana'
  if (diffDays === -1) return 'Ayer'
  const sameYear = parseISODate(dueDate).getFullYear() === now.getFullYear()
  return (sameYear ? SHORT_DATE : LONG_DATE).format(due)
}

export function formatLongDate(dueDate: string): string {
  return LONG_DATE.format(parseISODate(dueDate))
}

function normalize(text: string): string {
  return normalizeSearch(text)
}

export function matchesSearch(card: Card, search: string, tags: { id: string; name: string }[] = []): boolean {
  const query = normalize(search)
  if (!query) return true
  const haystack = [
    card.title,
    card.description,
    ...card.subtasks.map((s) => s.title),
    ...tags.filter((t) => card.tagIds.includes(t.id)).map((t) => t.name),
  ]
    .join('\n')
    .toLowerCase()
  return normalize(haystack).includes(query)
}

/** Indica si una tarjeta supera todos los filtros activos. */
export function matchesFilters(
  card: Card,
  filters: CardFilters,
  options: { search?: string; tags?: { id: string; name: string }[]; now?: Date } = {},
): boolean {
  const { search = '', tags = [], now = new Date() } = options

  if (!matchesSearch(card, search, tags)) return false

  if (filters.priorities.length > 0 && !filters.priorities.includes(card.priority)) return false

  if (filters.tagIds.length > 0 && !filters.tagIds.some((id) => card.tagIds.includes(id))) return false

  if (filters.due !== 'all') {
    if (filters.due === 'none') {
      if (card.dueDate !== null) return false
    } else {
      if (card.dueDate === null) return false
      const status = dueStatus(card.dueDate, now)
      const today = startOfDay(now)
      const due = startOfDay(parseISODate(card.dueDate))
      const diffDays = Math.round((due - today) / 86_400_000)
      const passes: Record<Exclude<DueFilter, 'all' | 'none'>, boolean> = {
        overdue: status === 'overdue',
        today: status === 'today',
        week: diffDays >= 0 && diffDays <= 7,
      }
      if (!passes[filters.due]) return false
    }
  }

  if (filters.subtasks !== 'all') {
    const { done, total } = subtaskProgress(card)
    const passes: Record<SubtaskFilter, boolean> = {
      all: true,
      incomplete: total > 0 && done < total,
      complete: total > 0 && done === total,
      with: total > 0,
      without: total === 0,
    }
    if (!passes[filters.subtasks]) return false
  }

  return true
}

export function activeFiltersCount(filters: CardFilters): number {
  let count = 0
  if (filters.tagIds.length > 0) count += 1
  if (filters.priorities.length > 0) count += 1
  if (filters.due !== 'all') count += 1
  if (filters.subtasks !== 'all') count += 1
  return count
}

/** Tarjetas visibles en el tablero: ni archivadas ni en la papelera. */
export function isActiveCard(card: Card): boolean {
  return !card.archived && card.deletedAt === null
}

export function sortCards(cards: Card[], sort: ListSort, columns: Column[]): Card[] {
  const columnRank = new Map(columns.map((c, i) => [c.id, c.order ?? i]))
  const progress = (card: Card) => {
    const { done, total } = subtaskProgress(card)
    return total === 0 ? 0 : done / total
  }
  const value = (card: Card): string | number => {
    switch (sort.key) {
      case 'title':
        return normalize(card.title)
      case 'column':
        return columnRank.get(card.columnId) ?? Number.MAX_SAFE_INTEGER
      case 'priority':
        return PRIORITY_RANK[card.priority]
      case 'dueDate':
        return card.dueDate === null ? Number.MAX_SAFE_INTEGER : startOfDay(parseISODate(card.dueDate))
      case 'progress':
        return progress(card)
    }
  }
  const direction = sort.direction === 'asc' ? 1 : -1
  return [...cards].sort((a, b) => {
    const va = value(a)
    const vb = value(b)
    if (va < vb) return -1 * direction
    if (va > vb) return 1 * direction
    return a.order - b.order
  })
}

/** Inicio del fin de semana (sábado) de la semana actual. */
export function upcomingWeekend(now: Date = new Date()): string {
  const monday = startOfWeek(now)
  monday.setDate(monday.getDate() + 5)
  return toISODate(monday)
}
