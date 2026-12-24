export type Priority = 'low' | 'medium' | 'high' | 'urgent'

export interface Subtask {
  id: string
  title: string
  completed: boolean
}

export interface Card {
  id: string
  columnId: string
  order: number
  title: string
  /** Descripción en Markdown */
  description: string
  priority: Priority
  tagIds: string[]
  /** Fecha límite en formato ISO `YYYY-MM-DD` */
  dueDate: string | null
  subtasks: Subtask[]
  archived: boolean
  /** Fecha ISO en la que se envió a la papelera; `null` si no está eliminada */
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Column {
  id: string
  title: string
  color: ColumnColor
  order: number
  /** Límite de trabajo en curso (WIP); `null` = sin límite */
  wipLimit: number | null
}

export interface Tag {
  id: string
  name: string
  color: TagColor
}

export interface Board {
  id: string
  name: string
  description: string
  columns: Column[]
  tags: Tag[]
  cards: Card[]
  createdAt: string
  updatedAt: string
}

/** Colores disponibles para columnas */
export type ColumnColor =
  | 'none'
  | 'slate'
  | 'red'
  | 'orange'
  | 'amber'
  | 'green'
  | 'teal'
  | 'blue'
  | 'violet'
  | 'pink'

/** Colores disponibles para etiquetas */
export type TagColor = Exclude<ColumnColor, 'none'>

export type BoardViewMode = 'board' | 'list'
export type Theme = 'dark' | 'light'

export type DueFilter = 'all' | 'overdue' | 'today' | 'week' | 'none'
export type SubtaskFilter = 'all' | 'incomplete' | 'complete' | 'with' | 'without'

export interface CardFilters {
  /** IDs de etiquetas seleccionadas (OR) */
  tagIds: string[]
  /** Prioridades seleccionadas (OR) */
  priorities: Priority[]
  due: DueFilter
  subtasks: SubtaskFilter
}

export type ListSortKey = 'title' | 'column' | 'priority' | 'dueDate' | 'progress'

export interface ListSort {
  key: ListSortKey
  direction: 'asc' | 'desc'
}
