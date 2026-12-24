import { z } from 'zod'
import type { Board, ColumnColor, Priority, TagColor } from '../types/kanban'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

export const priorities: readonly [Priority, ...Priority[]] = ['low', 'medium', 'high', 'urgent']

export const columnColors: readonly [ColumnColor, ...ColumnColor[]] = [
  'none',
  'slate',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
]

export const tagColors: readonly [TagColor, ...TagColor[]] = [
  'slate',
  'red',
  'orange',
  'amber',
  'green',
  'teal',
  'blue',
  'violet',
  'pink',
]

/**
 * Comprueba que una fecha `AAAA-MM-DD` exista de verdad en el calendario.
 * El formato se valida aparte para no duplicar errores cuando ya no coincide.
 */
function isRealDate(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

const isoDate = z
  .string()
  .regex(ISO_DATE, 'Se esperaba una fecha con formato AAAA-MM-DD')
  .refine((value) => !ISO_DATE.test(value) || isRealDate(value), 'La fecha no existe en el calendario')

const isoDateTime = z
  .string()
  .regex(ISO_DATETIME, 'Se esperaba una fecha ISO válida (por ejemplo 2026-01-31T10:00:00.000Z)')
  .refine((value) => !ISO_DATETIME.test(value) || !Number.isNaN(Date.parse(value)), 'La fecha y hora no son válidas')

export const subtaskSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    completed: z.boolean(),
  })
  .strict()

export const cardSchema = z
  .object({
    id: z.string().min(1),
    columnId: z.string().min(1),
    order: z.number().int().nonnegative(),
    title: z.string().min(1, 'El título no puede estar vacío'),
    description: z.string(),
    priority: z.enum(priorities),
    tagIds: z.array(z.string().min(1)),
    dueDate: isoDate.nullable(),
    subtasks: z.array(subtaskSchema),
    archived: z.boolean(),
    deletedAt: isoDateTime.nullable(),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict()

export const columnSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1, 'El título no puede estar vacío'),
    color: z.enum(columnColors),
    order: z.number().int().nonnegative(),
    wipLimit: z.number().int().positive().nullable(),
  })
  .strict()

export const tagSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1, 'El nombre no puede estar vacío'),
    color: z.enum(tagColors),
  })
  .strict()

export const boardSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1, 'El nombre no puede estar vacío'),
    description: z.string(),
    columns: z.array(columnSchema),
    tags: z.array(tagSchema),
    cards: z.array(cardSchema),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict()
  .superRefine((board, ctx) => {
    const columnIds = new Set(board.columns.map((c) => c.id))
    const seenColumnIds = new Set<string>()
    board.columns.forEach((column, index) => {
      if (seenColumnIds.has(column.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `El id de columna «${column.id}» está duplicado`,
          path: ['columns', index, 'id'],
        })
      }
      seenColumnIds.add(column.id)
    })
    const tagIds = new Set(board.tags.map((t) => t.id))
    const cardIds = new Set<string>()
    const tagNames = new Map<string, number>()
    const seenTagIds = new Set<string>()

    board.tags.forEach((tag, index) => {
      if (seenTagIds.has(tag.id)) {
        ctx.addIssue({
          code: 'custom',
          message: `El id de etiqueta «${tag.id}» está duplicado`,
          path: ['tags', index, 'id'],
        })
      }
      seenTagIds.add(tag.id)
      const key = tag.name.trim().toLowerCase()
      const count = tagNames.get(key) ?? 0
      tagNames.set(key, count + 1)
      if (count > 0) {
        ctx.addIssue({
          code: 'custom',
          message: `Hay etiquetas duplicadas con el nombre «${tag.name}»`,
          path: ['tags', index, 'name'],
        })
      }
    })

    board.cards.forEach((card, index) => {
      const base = ['cards', index]
      // Las tarjetas en la papelera pueden conservar la referencia a una columna ya eliminada;
      // se reubican al restaurarlas. El resto debe apuntar a una columna existente.
      if (card.deletedAt === null && !columnIds.has(card.columnId)) {
        ctx.addIssue({
          code: 'custom',
          message: `La tarjeta «${card.title}» pertenece a una columna que no existe`,
          path: [...base, 'columnId'],
        })
      }
      card.tagIds.forEach((tagId, tagIndex) => {
        if (!tagIds.has(tagId)) {
          ctx.addIssue({
            code: 'custom',
            message: `La tarjeta «${card.title}» usa una etiqueta que no existe`,
            path: [...base, 'tagIds', tagIndex],
          })
        }
      })
      if (cardIds.has(card.id)) {
        ctx.addIssue({ code: 'custom', message: `El id de la tarjeta está duplicado`, path: [...base, 'id'] })
      }
      cardIds.add(card.id)
    })
  })

export const boardCollectionSchema = z.array(boardSchema).min(1, 'Debe haber al menos un tablero')

/** Formato del archivo exportado por la aplicación. */
export const exportFileSchema = z
  .object({
    app: z.literal('kanban-personal'),
    version: z.literal(1),
    exportedAt: isoDateTime,
    kind: z.enum(['board', 'backup']),
    boards: boardCollectionSchema,
  })
  .strict()

export type ExportFile = z.infer<typeof exportFileSchema>

export type ImportSource = 'file' | 'board' | 'collection'

export type ParseResult =
  | { ok: true; boards: Board[]; source: ImportSource }
  | { ok: false; errors: string[] }

/** Etiquetas en español para las rutas de los errores de validación. */
const FIELD_LABELS: Record<string, string> = {
  app: 'aplicación',
  version: 'versión',
  exportedAt: 'fecha de exportación',
  kind: 'tipo',
  boards: 'tableros',
  id: 'id',
  name: 'nombre',
  description: 'descripción',
  columns: 'columnas',
  tags: 'etiquetas',
  cards: 'tarjetas',
  title: 'título',
  color: 'color',
  order: 'orden',
  wipLimit: 'límite WIP',
  columnId: 'columna',
  priority: 'prioridad',
  tagIds: 'etiquetas de la tarjeta',
  dueDate: 'fecha límite',
  subtasks: 'subtareas',
  completed: 'completada',
  archived: 'archivada',
  deletedAt: 'fecha de eliminación',
  createdAt: 'fecha de creación',
  updatedAt: 'fecha de actualización',
}

const ROOT_LABELS: Record<ImportSource, string> = {
  file: 'Archivo',
  board: 'Tablero',
  collection: 'Tableros',
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function describePath(path: PropertyKey[], source: ImportSource): string {
  const parts: string[] = []
  path.forEach((segment, index) => {
    if (typeof segment === 'number') {
      parts.push(`nº ${segment + 1}`)
      return
    }
    const isRoot = index === 0 && source === 'file'
    const label = typeof segment === 'string' ? (FIELD_LABELS[segment] ?? segment) : String(segment)
    parts.push(isRoot ? capitalize(label) : label)
  })
  if (parts.length === 0) return ROOT_LABELS[source]
  return [ROOT_LABELS[source], ...parts].join(' › ')
}

function describeIssue(issue: z.ZodIssue, source: ImportSource): string {
  const where = describePath(issue.path, source)
  let detail: string
  switch (issue.code) {
    case 'invalid_type':
      detail = `tipo incorrecto: se esperaba «${issue.expected}»`
      break
    case 'invalid_value': {
      // Zod 4 agrupa aquí los valores de enumeración y los formatos.
      const options = 'values' in issue && Array.isArray(issue.values) ? issue.values : []
      detail =
        options.length > 0
          ? `valor no permitido. Opciones: ${options.join(', ')}`
          : `valor no válido${issue.input === undefined ? ' (falta este campo)' : ''}`
      break
    }
    case 'too_small':
      detail = `el valor es demasiado pequeño (mínimo: ${issue.minimum})`
      break
    case 'too_big':
      detail = `el valor es demasiado grande (máximo: ${issue.maximum})`
      break
    case 'unrecognized_keys':
      detail = `campos no permitidos: ${issue.keys.join(', ')}`
      break
    default:
      detail = issue.message
  }
  return `${where}: ${detail}`
}

export function formatZodError(error: z.ZodError, source: ImportSource): string[] {
  return error.issues.slice(0, 12).map((issue) => describeIssue(issue, source))
}

/** Convierte un texto JSON en tableros validados, o en una lista de errores legibles. */
export function parseImportJson(text: string): ParseResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    return { ok: false, errors: ['El archivo no es un JSON válido.', String(error instanceof Error ? error.message : error)] }
  }

  if (Array.isArray(json)) {
    const result = boardCollectionSchema.safeParse(json)
    return result.success
      ? { ok: true, boards: result.data, source: 'collection' }
      : { ok: false, errors: formatZodError(result.error, 'collection') }
  }

  if (json !== null && typeof json === 'object') {
    if ('app' in json || 'boards' in json || 'kind' in json) {
      const result = exportFileSchema.safeParse(json)
      return result.success
        ? { ok: true, boards: result.data.boards, source: 'file' }
        : { ok: false, errors: formatZodError(result.error, 'file') }
    }
    if ('columns' in json || 'cards' in json) {
      const result = boardSchema.safeParse(json)
      return result.success
        ? { ok: true, boards: [result.data], source: 'board' }
        : { ok: false, errors: formatZodError(result.error, 'board') }
    }
  }

  return {
    ok: false,
    errors: ['Formato no reconocido: se esperaba un tablero, una lista de tableros o un archivo exportado por esta aplicación.'],
  }
}
