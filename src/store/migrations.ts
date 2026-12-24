/**
 * Migraciones del estado persistido en `localStorage`.
 *
 * Cada entrada transforma el estado guardado con la versión `n` al formato de la versión `n + 1`.
 * Al cambiar el modelo de datos: sube `SCHEMA_VERSION` y añade una nueva entrada aquí.
 */
export const SCHEMA_VERSION = 1

type Migration = (state: unknown) => unknown

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** v0 → v1: las tarjetas pasan a tener `archived` y `deletedAt`; aparece el bloque `ui`. */
const migrate0to1: Migration = (state) => {
  if (!isRecord(state)) return state
  const boards = Array.isArray(state.boards) ? state.boards : []
  return {
    ...state,
    schemaVersion: 1,
    boards: boards.map((board: unknown) => {
      if (!isRecord(board) || !Array.isArray(board.cards)) return board
      return {
        ...board,
        cards: board.cards.map((card: unknown) =>
          isRecord(card)
            ? { archived: false, deletedAt: null, ...card }
            : card,
        ),
      }
    }),
    ui: { theme: 'dark', ...(isRecord(state.ui) ? state.ui : {}) },
  }
}

export const migrations: Record<number, Migration> = {
  0: migrate0to1,
}

/** Aplica en orden todas las migraciones necesarias para llegar a la versión actual. */
export function migratePersistedState(state: unknown, fromVersion: number): unknown {
  let current = state
  for (let version = fromVersion; version < SCHEMA_VERSION; version += 1) {
    const step = migrations[version]
    if (!step) throw new Error(`No existe una migración desde la versión ${version}`)
    current = step(current)
  }
  return current
}
