import type { Board, Card, Column } from '../types/kanban'
import { newId } from './ids'

export type { ExportFile } from './schemas'

export interface ExportPayloadInput {
  kind: 'board' | 'backup'
  boards: Board[]
}

/** Construye el objeto que se escribe al exportar. */
export function buildExportPayload({ kind, boards }: ExportPayloadInput): ExportPayloadInput & {
  app: 'kanban-personal'
  version: 1
  exportedAt: string
} {
  return { app: 'kanban-personal', version: 1, exportedAt: new Date().toISOString(), kind, boards }
}

export function serializeExport(payload: ReturnType<typeof buildExportPayload>): string {
  return JSON.stringify(payload, null, 2)
}

/** Descarga (o copia) un archivo JSON en el navegador. */
export function downloadJSON(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // En navegadores antiguos `revokeObjectURL` puede no existir
  setTimeout(() => URL.revokeObjectURL?.(url), 1000)
}

export function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text()
  // Navegadores antiguos sin Blob.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo'))
    reader.readAsText(file)
  })
}

export function slugify(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'tablero'
  )
}

/** Asigna identificadores nuevos a todo el tablero conservando las referencias internas. */
export function regenerateBoardIds(board: Board, suffix = ''): Board {
  const columnMap = new Map(board.columns.map((c) => [c.id, newId('col')]))
  const tagMap = new Map(board.tags.map((t) => [t.id, newId('tag')]))
  const columns: Column[] = board.columns.map((column) => ({ ...column, id: columnMap.get(column.id) ?? column.id }))
  const tags = board.tags.map((tag) => ({ ...tag, id: tagMap.get(tag.id) ?? tag.id }))
  const cards: Card[] = board.cards.map((card) => ({
    ...card,
    id: newId('card'),
    columnId: columnMap.get(card.columnId) ?? card.columnId,
    tagIds: card.tagIds.map((id) => tagMap.get(id) ?? id),
    subtasks: card.subtasks.map((subtask) => ({ ...subtask, id: newId('subtask') })),
  }))
  return { ...board, id: newId('board'), name: `${board.name}${suffix}`, columns, tags, cards }
}

function collectIds(board: Board): string[] {
  return [
    board.id,
    ...board.columns.map((c) => c.id),
    ...board.tags.map((t) => t.id),
    ...board.cards.flatMap((c) => [c.id, ...c.subtasks.map((s) => s.id)]),
  ]
}

/** Une tableros importados a los existentes sin perder ninguno de los dos. */
export function mergeBoards(existing: Board[], incoming: Board[]): Board[] {
  const result = [...existing]
  const usedIds = new Set(existing.flatMap(collectIds))
  const usedNames = new Set(existing.map((b) => b.name.trim().toLowerCase()))

  for (const board of incoming) {
    const collides = collectIds(board).some((id) => usedIds.has(id))
    const nameTaken = usedNames.has(board.name.trim().toLowerCase())
    const merged = collides
      ? regenerateBoardIds(board, nameTaken ? ' (importado)' : '')
      : nameTaken
        ? { ...board, name: `${board.name} (importado)` }
        : board

    collectIds(merged).forEach((id) => usedIds.add(id))
    usedNames.add(merged.name.trim().toLowerCase())
    result.push(merged)
  }

  return result
}
