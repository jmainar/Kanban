import type { Board, Card } from '../types/kanban'
import { PRIORITY_LABELS } from './filters'

/** Versión Markdown de una tarjeta, para copiarla al portapapeles. */
export function cardToMarkdown(card: Card, board: Board): string {
  const column = board.columns.find((c) => c.id === card.columnId)?.title ?? 'Sin columna'
  const tags = board.tags.filter((tag) => card.tagIds.includes(tag.id)).map((tag) => tag.name)
  const lines: string[] = [`# ${card.title}`, '']
  lines.push(`- **Prioridad:** ${PRIORITY_LABELS[card.priority]}`)
  lines.push(`- **Columna:** ${column}`)
  if (card.dueDate) lines.push(`- **Fecha límite:** ${card.dueDate}`)
  if (tags.length > 0) lines.push(`- **Etiquetas:** ${tags.join(', ')}`)
  if (card.subtasks.length > 0) {
    lines.push('', '## Subtareas')
    card.subtasks.forEach((subtask) => lines.push(`- [${subtask.completed ? 'x' : ' '}] ${subtask.title}`))
  }
  if (card.description.trim()) lines.push('', '## Descripción', '', card.description.trim())
  return lines.join('\n') + '\n'
}

/** Copia texto al portapapeles con un método alternativo para contextos no seguros. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Se usa el método alternativo
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}
