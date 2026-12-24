import { type DragEvent, type KeyboardEvent } from 'react'
import type { Card, Tag } from '../../types/kanban'
import { cn } from '../../utils/cn'
import { DescriptionIndicator, DueChip, PriorityBar, SubtaskSummary, TagChip } from '../ui/chips'

export interface CardItemProps {
  card: Card
  tags: Tag[]
  dragging?: boolean
  onOpen: (cardId: string) => void
  onDragStart: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
}

/** Tarjeta del tablero. Se puede arrastrar (HTML5) y se abre con clic o Enter. */
export function CardItem({ card, tags, dragging = false, onOpen, onDragStart, onDragEnd }: CardItemProps) {
  const cardTags = tags.filter((tag) => card.tagIds.includes(tag.id))

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpen(card.id)
    }
  }

  return (
    <article
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={() => onOpen(card.id)}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Abrir tarjeta ${card.title}`}
      data-card-item={card.id}
      className={cn(
        'group flex cursor-grab gap-2 rounded-lg border border-neutral-200 bg-white p-2.5 shadow-sm transition-[box-shadow,border-color,opacity,transform] duration-100',
        'hover:border-neutral-300 hover:shadow-md dark:border-neutral-700/70 dark:bg-neutral-800 dark:hover:border-neutral-600',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 active:cursor-grabbing',
        dragging && 'opacity-40 ring-2 ring-indigo-500/50',
      )}
    >
      <PriorityBar priority={card.priority} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-sm leading-snug break-words text-neutral-900 select-none dark:text-neutral-100">{card.title}</p>
        {cardTags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {cardTags.map((tag) => (
              <TagChip key={tag.id} tag={tag} />
            ))}
          </div>
        )}
        {(card.dueDate || card.subtasks.length > 0 || card.description.trim()) && (
          <div className="mt-0.5 flex items-center gap-1.5">
            {card.dueDate && <DueChip dueDate={card.dueDate} />}
            <SubtaskSummary card={card} />
            {card.description.trim() && <DescriptionIndicator />}
          </div>
        )}
      </div>
    </article>
  )
}
