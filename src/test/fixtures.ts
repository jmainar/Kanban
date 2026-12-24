import { vi } from 'vitest'
import type { Board, Card, Priority } from '../types/kanban'
import { EMPTY_FILTERS } from '../utils/filters'
import { clearToastTimers, useKanbanStore } from '../store/useKanbanStore'

const NOW = '2026-01-10T10:00:00.000Z'

function makeCard(id: string, columnId: string, order: number, title: string, extra: Partial<Card> = {}): Card {
  return {
    id,
    columnId,
    order,
    title,
    description: '',
    priority: 'medium' satisfies Priority,
    tagIds: [],
    dueDate: null,
    subtasks: [],
    archived: false,
    deletedAt: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  }
}

/** Tablero de prueba con tres columnas y cuatro tarjetas activas. */
export function makeBoard(overrides: Partial<Board> = {}): Board {
  return {
    id: 'board_1',
    name: 'Tablero de prueba',
    description: '',
    columns: [
      { id: 'col_todo', title: 'Pendientes', color: 'slate', order: 0, wipLimit: null },
      { id: 'col_doing', title: 'En curso', color: 'blue', order: 1, wipLimit: 2 },
      { id: 'col_done', title: 'Hecho', color: 'green', order: 2, wipLimit: null },
    ],
    tags: [
      { id: 'tag_frontend', name: 'Frontend', color: 'teal' },
      { id: 'tag_bug', name: 'Bug', color: 'red' },
    ],
    cards: [
      makeCard('card_design', 'col_todo', 0, 'Diseñar la portada', {
        tagIds: ['tag_frontend'],
        description: '## Objetivo\n\nUna portada **minimalista**.',
        subtasks: [
          { id: 'sub_1', title: 'Boceto', completed: true },
          { id: 'sub_2', title: 'Revisión', completed: false },
        ],
      }),
      makeCard('card_fix', 'col_todo', 1, 'Corregir el error de login', { priority: 'urgent', tagIds: ['tag_bug'] }),
      makeCard('card_api', 'col_doing', 0, 'Documentar la API', { priority: 'low', dueDate: '2026-01-15' }),
      makeCard('card_release', 'col_done', 0, 'Publicar la versión 1.0'),
    ],
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  }
}

/** Sustituye todo el estado del store por un estado limpio y conocido. */
export function resetStore(boards: Board[] = [makeBoard()]): void {
  clearToastTimers()
  useKanbanStore.setState({
    schemaVersion: 1,
    boards,
    activeBoardId: boards[0]?.id ?? null,
    past: [],
    future: [],
    search: '',
    filters: { ...EMPTY_FILTERS, tagIds: [], priorities: [] },
    activeCardId: null,
    commandOpen: false,
    modal: null,
    toasts: [],
    focusCardTitle: false,
    theme: 'dark',
    view: 'board',
    sidebarCollapsed: false,
  })
}

/** Objeto `dataTransfer` mínimo para simular arrastres nativos en jsdom. */
export function mockDataTransfer() {
  return {
    setData: vi.fn(),
    getData: vi.fn(() => ''),
    effectAllowed: 'move',
    dropEffect: 'move',
    types: [] as string[],
    files: [] as File[],
  }
}
