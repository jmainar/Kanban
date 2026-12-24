import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type {
  Board,
  BoardViewMode,
  Card,
  CardFilters,
  Column,
  Tag,
  TagColor,
  Theme,
} from '../types/kanban'
import { createCard, type CardInput } from '../data/cardFactory'
import { createSeedBoard, instantiateTemplate, isTemplateId } from '../data/boardTemplates'
import { SCHEMA_VERSION, migratePersistedState } from './migrations'
import { EMPTY_FILTERS } from '../utils/filters'
import { mergeBoards } from '../utils/importExport'
import { newId } from '../utils/ids'

export const HISTORY_LIMIT = 50
export const STORAGE_KEY = 'kanban-personal'

/** Temporizadores de los avisos, para poder cancelarlos al cerrarlos o al reiniciar el estado. */
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>()

export function clearToastTimers(): void {
  for (const timer of toastTimers.values()) clearTimeout(timer)
  toastTimers.clear()
}

export type ModalName =
  | 'templates'
  | 'importExport'
  | 'archiveTrash'
  | 'tags'
  | 'deleteBoard'
  | 'deleteColumn'
  | 'boardDescription'

export interface ModalState {
  name: ModalName
  /** Columna sobre la que actúa el modal (p. ej. al eliminar una columna) */
  columnId?: string
}

export type ToastKind = 'success' | 'info' | 'error'

export interface Toast {
  id: string
  message: string
  kind: ToastKind
}

export interface DeleteColumnOptions {
  /** Columna a la que se mueven las tarjetas */
  moveCardsTo?: string
  /** Si es `true`, las tarjetas se envían a la papelera */
  trashCards?: boolean
}

/** Parte del estado que participa en Deshacer / Rehacer. */
export interface Snapshot {
  boards: Board[]
  activeBoardId: string | null
}

export type CardPatch = Partial<
  Pick<Card, 'title' | 'description' | 'priority' | 'tagIds' | 'dueDate' | 'subtasks'>
>

export type ColumnPatch = Partial<Pick<Column, 'title' | 'color' | 'wipLimit'>>

export interface KanbanState extends Snapshot {
  schemaVersion: number
  past: Snapshot[]
  future: Snapshot[]

  // Interfaz (solo `theme`, `view` y `sidebarCollapsed` se guardan)
  theme: Theme
  view: BoardViewMode
  sidebarCollapsed: boolean
  search: string
  filters: CardFilters
  activeCardId: string | null
  commandOpen: boolean
  modal: ModalState | null
  toasts: Toast[]
  /** Al crear una tarjeta con el atajo `N`, el panel enfoca y selecciona su título */
  focusCardTitle: boolean

  // Historial
  undo: () => void
  redo: () => void

  // Tableros
  createBoard: (templateId: string, name?: string) => string
  updateBoard: (boardId: string, patch: Partial<Pick<Board, 'name' | 'description'>>) => void
  deleteBoard: (boardId: string) => void
  setActiveBoard: (boardId: string) => void

  // Etiquetas
  /** Devuelve el id de la etiqueta o `''` si el tablero no existe */
  createTag: (boardId: string, input: { name: string; color: TagColor }) => string
  updateTag: (boardId: string, tagId: string, patch: Partial<Pick<Tag, 'name' | 'color'>>) => void
  deleteTag: (boardId: string, tagId: string) => void

  // Columnas
  /** Devuelve el id de la columna o `''` si el tablero no existe */
  addColumn: (boardId: string, title: string) => string
  updateColumn: (boardId: string, columnId: string, patch: ColumnPatch) => void
  moveColumn: (boardId: string, columnId: string, toIndex: number) => void
  deleteColumn: (boardId: string, columnId: string, options?: DeleteColumnOptions) => void

  // Tarjetas
  /** Devuelve el id de la tarjeta o `''` si el tablero o la columna no existen */
  addCard: (boardId: string, input: CardInput) => string
  /** Crea una tarjeta en la primera columna del tablero activo y abre su panel */
  createQuickCard: () => string
  /** Devuelve `true` una sola vez si el panel debe enfocar el título al abrirse */
  consumeTitleFocus: () => boolean
  updateCard: (boardId: string, cardId: string, patch: CardPatch) => void
  moveCard: (boardId: string, cardId: string, toColumnId: string, toIndex: number) => void
  /** Con el tercer argumento omitido, archiva la tarjeta */
  archiveCard: (boardId: string, cardId: string, archived?: boolean) => void
  trashCard: (boardId: string, cardId: string) => void
  restoreCard: (boardId: string, cardId: string, columnId?: string) => void
  deleteCardPermanently: (boardId: string, cardId: string) => void
  emptyTrash: (boardId: string) => void
  /** Vacía la papelera de todos los tableros en un solo paso del historial */
  emptyTrashAll: () => void
  /** Devuelve el id de la copia o `''` si la tarjeta no existe */
  duplicateCard: (boardId: string, cardId: string) => string

  // Importar
  replaceBoards: (boards: Board[]) => void
  mergeImportedBoards: (boards: Board[]) => void

  // Interfaz
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
  setView: (view: BoardViewMode) => void
  toggleSidebar: () => void
  setSearch: (search: string) => void
  setFilters: (filters: Partial<CardFilters>) => void
  resetFilters: () => void
  openCard: (cardId: string | null) => void
  closeCard: () => void
  openModal: (modal: ModalState) => void
  closeModal: () => void
  setCommandOpen: (open: boolean) => void
  notify: (message: string, kind?: ToastKind) => void
  dismissToast: (id: string) => void
}

const now = (): string => new Date().toISOString()

/** Devuelve una copia del tablero con `updatedAt` al día. */
function touch(board: Board): Board {
  return { ...board, updatedAt: now() }
}

function orderByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order)
}

function renumber<T extends { order: number }>(items: T[]): T[] {
  return items.map((item, index) => ({ ...item, order: index }))
}

/** Copia del parche sin las claves con valor `undefined`. */
function definedPatch<T extends object>(patch: Partial<T>): Partial<T> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) result[key] = value
  }
  return result as Partial<T>
}

/** Indica si el parche cambia de verdad algún campo del objeto (evita pasos vacíos en el historial). */
function patchChanges<T extends object>(target: T, patch: Partial<T>): boolean {
  return (Object.keys(patch) as Array<keyof T>).some((key) => {
    const next = patch[key]
    if (next === undefined) return false
    const prev = target[key]
    if (Object.is(prev, next)) return false
    if (typeof prev === 'object' && prev !== null && typeof next === 'object' && next !== null) {
      return JSON.stringify(prev) !== JSON.stringify(next)
    }
    return true
  })
}

/** Aplica `fn` al tablero indicado. Si el tablero no existe o no cambia, devuelve el mismo objeto. */
function mapBoard(state: Snapshot, boardId: string, fn: (board: Board) => Board): Snapshot {
  let changed = false
  const boards = state.boards.map((board) => {
    if (board.id !== boardId) return board
    const next = fn(board)
    if (next !== board) changed = true
    return next
  })
  return changed ? { boards, activeBoardId: state.activeBoardId } : state
}

function moveCardInBoard(board: Board, cardId: string, toColumnId: string, toIndex: number): Board {
  const card = board.cards.find((c) => c.id === cardId)
  if (!card) return board
  if (!board.columns.some((c) => c.id === toColumnId)) return board

  const sourceColumnId = card.columnId
  const sourceCards = orderByOrder(board.cards.filter((c) => c.columnId === sourceColumnId && c.id !== cardId))
  const targetCards = orderByOrder(board.cards.filter((c) => c.columnId === toColumnId && c.id !== cardId))
  const index = Math.max(0, Math.min(Math.trunc(toIndex), targetCards.length))
  // Soltar una tarjeta en la posición que ya ocupa no es un cambio
  if (card.columnId === toColumnId && card.order === index) return board

  targetCards.splice(index, 0, { ...card, columnId: toColumnId, updatedAt: now() })

  // Tarjetas que no pertenecen a ninguna de las dos columnas implicadas
  const untouched = board.cards.filter(
    (c) => c.id !== cardId && c.columnId !== sourceColumnId && c.columnId !== toColumnId,
  )
  const sameColumn = sourceColumnId === toColumnId
  return {
    ...board,
    cards: [
      ...untouched,
      ...(sameColumn ? [] : renumber(sourceCards)),
      ...renumber(targetCards),
    ],
  }
}

type Creator = (state: KanbanState) => Snapshot

/** Guarda el estado actual en el historial antes de aplicar un cambio de datos. */
function committing(state: KanbanState, next: Snapshot): Partial<KanbanState> {
  if (next === state) return {}
  const past = [...state.past, { boards: state.boards, activeBoardId: state.activeBoardId }]
  return { ...next, past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past, future: [] }
}

const initialState = () => {
  const seed = createSeedBoard()
  return { boards: [seed], activeBoardId: seed.id }
}

export const useKanbanStore = create<KanbanState>()(
  persist(
    (set, get) => {
      const commit = (creator: Creator) => set((state) => committing(state, creator(state)))

      return {
        schemaVersion: SCHEMA_VERSION,
        ...initialState(),
        past: [],
        future: [],

        theme: 'dark',
        view: 'board',
        sidebarCollapsed: false,
        search: '',
        filters: { ...EMPTY_FILTERS, tagIds: [], priorities: [] },
        activeCardId: null,
        commandOpen: false,
        modal: null,
        toasts: [],
        focusCardTitle: false,

        undo: () =>
          set((state) => {
            const previous = state.past[state.past.length - 1]
            if (!previous) return {}
            const current: Snapshot = { boards: state.boards, activeBoardId: state.activeBoardId }
            const future = [current, ...state.future]
            return {
              ...previous,
              past: state.past.slice(0, -1),
              future: future.length > HISTORY_LIMIT ? future.slice(0, HISTORY_LIMIT) : future,
            }
          }),

        redo: () =>
          set((state) => {
            const next = state.future[0]
            if (!next) return {}
            const current: Snapshot = { boards: state.boards, activeBoardId: state.activeBoardId }
            const past = [...state.past, current]
            return {
              ...next,
              past: past.length > HISTORY_LIMIT ? past.slice(past.length - HISTORY_LIMIT) : past,
              future: state.future.slice(1),
            }
          }),

        createBoard: (templateId, name) => {
          const id = isTemplateId(templateId) ? templateId : 'blank'
          const board = instantiateTemplate(id, name ?? '')
          const label = board.name
          set((state) =>
            committing(state, {
              boards: [...state.boards, board],
              activeBoardId: board.id,
            }),
          )
          get().notify(`Tablero «${label}» creado`, 'success')
          return board.id
        },

        updateBoard: (boardId, patch) => {
          const clean = definedPatch(patch)
          commit((state) =>
            mapBoard(state, boardId, (board) => (patchChanges(board, clean) ? touch({ ...board, ...clean }) : board)),
          )
        },

        deleteBoard: (boardId) => {
          const name = get().boards.find((b) => b.id === boardId)?.name
          if (!name) return
          set((state) => {
            if (!state.boards.some((b) => b.id === boardId)) return {}
            const boards = state.boards.filter((b) => b.id !== boardId)
            const activeBoardId =
              state.activeBoardId === boardId ? (boards[0]?.id ?? null) : state.activeBoardId
            return committing(state, { boards, activeBoardId })
          })
          get().notify(`Tablero «${name}» eliminado`, 'info')
        },

        setActiveBoard: (boardId) => {
          if (get().boards.some((b) => b.id === boardId)) set({ activeBoardId: boardId, search: '' })
        },

        createTag: (boardId, input) => {
          if (!get().boards.some((board) => board.id === boardId)) return ''
          const tag: Tag = { id: newId('tag'), name: input.name.trim(), color: input.color }
          commit((state) =>
            mapBoard(state, boardId, (board) => touch({ ...board, tags: [...board.tags, tag] })),
          )
          return tag.id
        },

        updateTag: (boardId, tagId, patch) => {
          const clean = definedPatch(patch)
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const tag = board.tags.find((item) => item.id === tagId)
              if (!tag || !patchChanges(tag, clean)) return board
              return {
                ...board,
                tags: board.tags.map((item) => (item.id === tagId ? { ...item, ...clean } : item)),
                updatedAt: now(),
              }
            }),
          )
        },

        deleteTag: (boardId, tagId) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              if (!board.tags.some((tag) => tag.id === tagId)) return board
              return {
                ...board,
                tags: board.tags.filter((tag) => tag.id !== tagId),
                cards: board.cards.map((card) =>
                  card.tagIds.includes(tagId) ? { ...card, tagIds: card.tagIds.filter((id) => id !== tagId) } : card,
                ),
                updatedAt: now(),
              }
            }),
          ),

        addColumn: (boardId, title) => {
          if (!get().boards.some((board) => board.id === boardId)) return ''
          const column: Column = {
            id: newId('col'),
            title: title.trim() || 'Nueva columna',
            color: 'slate',
            order: 0,
            wipLimit: null,
          }
          commit((state) =>
            mapBoard(state, boardId, (board) =>
              touch({ ...board, columns: [...board.columns, { ...column, order: board.columns.length }] }),
            ),
          )
          return column.id
        },

        updateColumn: (boardId, columnId, patch) => {
          const clean = definedPatch(patch)
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const column = board.columns.find((c) => c.id === columnId)
              if (!column || !patchChanges(column, clean)) return board
              return {
                ...board,
                columns: board.columns.map((c) => (c.id === columnId ? { ...c, ...clean } : c)),
                updatedAt: now(),
              }
            }),
          )
        },

        moveColumn: (boardId, columnId, toIndex) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const columns = orderByOrder(board.columns)
              const from = columns.findIndex((c) => c.id === columnId)
              if (from === -1) return board
              const index = Math.max(0, Math.min(Math.trunc(toIndex), columns.length - 1))
              if (from === index) return board
              const [moved] = columns.splice(from, 1)
              return touch({ ...board, columns: renumber([...columns.slice(0, index), moved, ...columns.slice(index)]) })
            }),
          ),

        deleteColumn: (boardId, columnId, options = {}) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              if (!board.columns.some((c) => c.id === columnId)) return board
              // El destino debe existir y no puede ser la propia columna que se elimina.
              // Si no es válido, las tarjetas se envían a la papelera en lugar de quedar huérfanas.
              const remainingColumns = board.columns.filter((c) => c.id !== columnId)
              const target =
                options.moveCardsTo && options.moveCardsTo !== columnId
                  ? board.columns.find((c) => c.id === options.moveCardsTo)
                  : undefined
              // Las tarjetas que van a la papelera apuntan a una columna que siga existiendo.
              const trashColumnId = target ? undefined : remainingColumns[0]?.id
              // Las tarjetas movidas se colocan al final de la columna de destino.
              let cards = board.cards.map((card) => {
                if (card.columnId !== columnId) return card
                const timestamp = now()
                return target
                  ? { ...card, columnId: target.id, order: 10_000 + card.order, updatedAt: timestamp }
                  : {
                      ...card,
                      ...(trashColumnId ? { columnId: trashColumnId } : {}),
                      deletedAt: timestamp,
                      archived: false,
                      updatedAt: timestamp,
                    }
              })
              if (target) {
                const inTarget = orderByOrder(cards.filter((c) => c.columnId === target.id))
                const rank = new Map(inTarget.map((c, i) => [c.id, i]))
                cards = cards.map((card) => {
                  const order = rank.get(card.id)
                  return order === undefined ? card : { ...card, order }
                })
              }
              return {
                ...board,
                columns: renumber(remainingColumns),
                cards,
                updatedAt: now(),
              }
            }),
          ),

        addCard: (boardId, input) => {
          const board = get().boards.find((b) => b.id === boardId)
          // Sin columna existente la tarjeta quedaría huérfana (invisible en el tablero y la lista).
          if (!board || !board.columns.some((column) => column.id === input.columnId)) return ''
          const card = createCard(input)
          commit((state) =>
            mapBoard(state, boardId, (target) => {
              const count = target.cards.filter((c) => c.columnId === card.columnId && c.deletedAt === null).length
              return touch({ ...target, cards: [...target.cards, { ...card, order: count }] })
            }),
          )
          return card.id
        },

        createQuickCard: () => {
          const state = get()
          const board = selectActiveBoard(state)
          const column = board ? orderByOrder(board.columns)[0] : undefined
          if (!board || !column) return ''
          const id = state.addCard(board.id, { columnId: column.id, title: 'Nueva tarjeta' })
          if (!id) return ''
          set({ activeCardId: id, focusCardTitle: true })
          return id
        },

        consumeTitleFocus: () => {
          if (!get().focusCardTitle) return false
          set({ focusCardTitle: false })
          return true
        },

        updateCard: (boardId, cardId, patch) => {
          const clean = definedPatch(patch)
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const card = board.cards.find((item) => item.id === cardId)
              if (!card || !patchChanges(card, clean)) return board
              return {
                ...board,
                cards: board.cards.map((item) =>
                  item.id === cardId ? { ...item, ...clean, updatedAt: now() } : item,
                ),
                updatedAt: now(),
              }
            }),
          )
        },

        moveCard: (boardId, cardId, toColumnId, toIndex) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => moveCardInBoard(board, cardId, toColumnId, toIndex)),
          ),

        archiveCard: (boardId, cardId, archived = true) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const card = board.cards.find((c) => c.id === cardId)
              if (!card || card.archived === archived) return board
              return {
                ...board,
                cards: board.cards.map((c) => (c.id === cardId ? { ...c, archived, updatedAt: now() } : c)),
                updatedAt: now(),
              }
            }),
          ),

        trashCard: (boardId, cardId) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const card = board.cards.find((c) => c.id === cardId)
              if (!card || card.deletedAt !== null) return board
              const timestamp = now()
              return {
                ...board,
                cards: board.cards.map((c) =>
                  c.id === cardId ? { ...c, deletedAt: timestamp, archived: false, updatedAt: timestamp } : c,
                ),
                updatedAt: timestamp,
              }
            }),
          ),

        restoreCard: (boardId, cardId, columnId) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              const card = board.cards.find((c) => c.id === cardId)
              // Solo se restauran tarjetas que estén en la papelera.
              if (!card || card.deletedAt === null) return board
              const target = columnId ?? card.columnId
              const column = board.columns.find((c) => c.id === target) ?? board.columns[0]
              if (!column) return board
              const inColumn = board.cards.filter((c) => c.columnId === column.id)
              const lastOrder = inColumn.reduce((max, c) => Math.max(max, c.order), -1)
              return {
                ...board,
                cards: board.cards.map((c) =>
                  c.id === cardId
                    ? { ...c, deletedAt: null, archived: false, columnId: column.id, order: lastOrder + 1, updatedAt: now() }
                    : c,
                ),
                updatedAt: now(),
              }
            }),
          ),

        deleteCardPermanently: (boardId, cardId) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              if (!board.cards.some((card) => card.id === cardId)) return board
              return {
                ...board,
                cards: board.cards.filter((card) => card.id !== cardId),
                updatedAt: now(),
              }
            }),
          ),

        emptyTrash: (boardId) =>
          commit((state) =>
            mapBoard(state, boardId, (board) => {
              if (!board.cards.some((card) => card.deletedAt !== null)) return board
              return {
                ...board,
                cards: board.cards.filter((card) => card.deletedAt === null),
                updatedAt: now(),
              }
            }),
          ),

        emptyTrashAll: () =>
          set((state) => {
            if (!state.boards.some((board) => board.cards.some((card) => card.deletedAt !== null))) return {}
            const boards = state.boards.map((board) =>
              board.cards.some((card) => card.deletedAt !== null)
                ? touch({ ...board, cards: board.cards.filter((card) => card.deletedAt === null) })
                : board,
            )
            return committing(state, { boards, activeBoardId: state.activeBoardId })
          }),

        duplicateCard: (boardId, cardId) => {
          const board = get().boards.find((item) => item.id === boardId)
          if (!board?.cards.some((card) => card.id === cardId)) return ''
          const duplicateId = newId('card')
          commit((state) =>
            mapBoard(state, boardId, (target) => {
              const original = target.cards.find((c) => c.id === cardId)
              if (!original) return target
              const duplicate: Card = {
                ...original,
                id: duplicateId,
                title: `${original.title} (copia)`,
                archived: false,
                deletedAt: null,
                subtasks: original.subtasks.map((s) => ({ ...s, id: newId('subtask'), completed: false })),
                createdAt: now(),
                updatedAt: now(),
              }
              const cards = target.cards.map((card) =>
                card.columnId === original.columnId && card.order > original.order
                  ? { ...card, order: card.order + 1 }
                  : card,
              )
              return touch({ ...target, cards: [...cards, { ...duplicate, order: original.order + 1 }] })
            }),
          )
          return duplicateId
        },

        replaceBoards: (boards) =>
          set((state) =>
            committing(state, { boards, activeBoardId: boards[0]?.id ?? null }),
          ),

        mergeImportedBoards: (boards) =>
          set((state) =>
            committing(state, {
              boards: mergeBoards(state.boards, boards),
              activeBoardId: state.activeBoardId ?? boards[0]?.id ?? null,
            }),
          ),

        setTheme: (theme) => set({ theme }),
        toggleTheme: () => set((state) => ({ theme: state.theme === 'dark' ? 'light' : 'dark' })),
        setView: (view) => set({ view }),
        toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
        setSearch: (search) => set({ search }),
        setFilters: (patch) => set((state) => ({ filters: { ...state.filters, ...patch } })),
        resetFilters: () => set({ filters: { ...EMPTY_FILTERS, tagIds: [], priorities: [] } }),

        openCard: (cardId) => set({ activeCardId: cardId, focusCardTitle: false }),
        closeCard: () => set({ activeCardId: null, focusCardTitle: false }),
        openModal: (modal) => set({ modal, commandOpen: false }),
        closeModal: () => set({ modal: null }),
        setCommandOpen: (open) => set({ commandOpen: open, ...(open ? { modal: null } : {}) }),

        notify: (message, kind = 'success') => {
          const toast: Toast = { id: newId('toast'), message, kind }
          set((state) => ({ toasts: [...state.toasts.slice(-2), toast] }))
          toastTimers.set(
            toast.id,
            setTimeout(() => get().dismissToast(toast.id), 4000),
          )
        },
        dismissToast: (id) => {
          const timer = toastTimers.get(id)
          if (timer !== undefined) {
            clearTimeout(timer)
            toastTimers.delete(id)
          }
          set((state) => (state.toasts.some((t) => t.id === id) ? { toasts: state.toasts.filter((t) => t.id !== id) } : {}))
        },
      }
    },
    {
      name: STORAGE_KEY,
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        schemaVersion: state.schemaVersion,
        boards: state.boards,
        activeBoardId: state.activeBoardId,
        ui: { theme: state.theme, view: state.view, sidebarCollapsed: state.sidebarCollapsed },
      }),
      merge: (persisted, current) => {
        const stored = persisted as Partial<KanbanState> & { ui?: Partial<KanbanState> }
        // `ui` solo vive en el almacenamiento; no debe quedarse como propiedad suelta del estado.
        const { ui: storedUi, ...storedState } = stored
        return {
          ...current,
          ...storedState,
          past: [],
          future: [],
          toasts: [],
          activeCardId: null,
          modal: null,
          commandOpen: false,
          focusCardTitle: false,
          theme: storedUi?.theme ?? 'dark',
          view: storedUi?.view ?? current.view,
          sidebarCollapsed: storedUi?.sidebarCollapsed ?? current.sidebarCollapsed,
        }
      },
      migrate: (state, version) => migratePersistedState(state, version) as KanbanState,
    },
  ),
)

/** Tablero que está abierto actualmente. */
export function selectActiveBoard(state: KanbanState): Board | undefined {
  return state.boards.find((b) => b.id === state.activeBoardId)
}

export function selectCanUndo(state: KanbanState): boolean {
  return state.past.length > 0
}

export function selectCanRedo(state: KanbanState): boolean {
  return state.future.length > 0
}
