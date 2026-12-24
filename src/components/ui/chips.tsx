import { CalendarDays, CheckSquare, AlignLeft } from 'lucide-react'
import type { Card, Tag } from '../../types/kanban'
import { palette, PRIORITY_STYLES } from '../../utils/colors'
import { cn } from '../../utils/cn'
import { dueStatus, formatDueDate, subtaskProgress } from '../../utils/filters'

export function TagChip({ tag, className }: { tag: Tag; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-32 items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium',
        palette(tag.color).soft,
        className,
      )}
      title={tag.name}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', palette(tag.color).dot)} />
      <span className="truncate">{tag.name}</span>
    </span>
  )
}

const DUE_STYLES: Record<ReturnType<typeof dueStatus>, string> = {
  none: '',
  overdue: 'bg-red-500/10 text-red-700 dark:text-red-300',
  today: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  soon: 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-300',
  later: 'bg-neutral-500/10 text-neutral-500 dark:text-neutral-400',
}

export function DueChip({ dueDate, className }: { dueDate: string; className?: string }) {
  const status = dueStatus(dueDate)
  const label = status === 'overdue' ? `Venció el ${formatDueDate(dueDate)}` : `Vence: ${formatDueDate(dueDate)}`
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium', DUE_STYLES[status], className)}
      title={label}
    >
      <CalendarDays size={12} />
      {status === 'overdue' ? 'Vencida' : formatDueDate(dueDate)}
    </span>
  )
}

export function SubtaskSummary({ card, className }: { card: Card; className?: string }) {
  const { done, total } = subtaskProgress(card)
  if (total === 0) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[11px] font-medium',
        done === total ? 'bg-green-500/10 text-green-700 dark:text-green-300' : 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-300',
        className,
      )}
      title={`${done} de ${total} subtareas completadas`}
    >
      <CheckSquare size={12} />
      {done}/{total}
    </span>
  )
}

export function DescriptionIndicator({ className }: { className?: string }) {
  return <AlignLeft size={12} className={cn('text-neutral-400 dark:text-neutral-500', className)} aria-label="Tiene descripción" />
}

export function PriorityBar({ priority, className }: { priority: Card['priority']; className?: string }) {
  return <span className={cn('h-full w-0.5 shrink-0 rounded-full', PRIORITY_STYLES[priority].bar, className)} />
}
