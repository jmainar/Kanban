import type { Card, Priority } from '../types/kanban'
import { newId } from '../utils/ids'

export interface CardInput {
  columnId: string
  title: string
  order?: number
  description?: string
  priority?: Priority
  tagIds?: string[]
  dueDate?: string | null
  subtasks?: { title: string; completed?: boolean }[]
}

/** Crea una tarjeta nueva con valores por defecto. */
export function createCard(input: CardInput): Card {
  const now = new Date().toISOString()
  return {
    id: newId('card'),
    columnId: input.columnId,
    order: input.order ?? 0,
    title: input.title.trim(),
    description: input.description ?? '',
    priority: input.priority ?? 'medium',
    tagIds: input.tagIds ?? [],
    dueDate: input.dueDate ?? null,
    subtasks: (input.subtasks ?? []).map((subtask) => ({
      id: newId('subtask'),
      title: subtask.title,
      completed: subtask.completed ?? false,
    })),
    archived: false,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  }
}
