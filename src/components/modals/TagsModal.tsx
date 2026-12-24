import { useState } from 'react'
import { Check, Plus, Tag as TagIcon, Trash2 } from 'lucide-react'
import type { Tag, TagColor } from '../../types/kanban'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { COLOR_NAMES, palette } from '../../utils/colors'
import { tagColors } from '../../utils/schemas'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Input } from '../ui/Input'

export function TagsModal() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const board = useKanbanStore(selectActiveBoard)
  const createTag = useKanbanStore((state) => state.createTag)
  const [name, setName] = useState('')
  const [color, setColor] = useState<TagColor>('blue')
  const [error, setError] = useState('')

  if (!board) return null

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    const duplicate = board.tags.some((tag) => tag.name.trim().toLowerCase() === trimmed.toLowerCase())
    if (duplicate) {
      setError('Ya existe una etiqueta con ese nombre.')
      return
    }
    createTag(board.id, { name: trimmed, color })
    setName('')
    setError('')
  }

  return (
    <Modal
      onClose={closeModal}
      title="Etiquetas"
      description="Crea, edita y elimina las etiquetas del tablero. Al eliminar una, se quita de todas sus tarjetas."
      width="md"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-3 dark:border-neutral-700"
      >
        <Input
          label="Nueva etiqueta"
          value={name}
          maxLength={40}
          placeholder="Nombre de la etiqueta"
          hint={error || undefined}
          onChange={(event) => {
            setName(event.target.value)
            setError('')
          }}
        />
        <div>
          <p className="mb-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">Color</p>
          <div role="radiogroup" aria-label="Color de la etiqueta" className="flex flex-wrap gap-1.5">
            {tagColors.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={color === option}
                title={COLOR_NAMES[option]}
                onClick={() => setColor(option)}
                className={cn(
                  'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full ring-indigo-500 ring-offset-1 hover:ring-1 dark:ring-offset-neutral-900',
                  color === option && 'ring-2',
                )}
              >
                <span className={cn('block h-5 w-5 rounded-full', palette(option).swatch)} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <Button type="submit" variant="primary" size="sm" disabled={!name.trim()}>
            <Plus size={14} /> Crear etiqueta
          </Button>
        </div>
      </form>

      <ul className="mt-4 flex flex-col gap-1.5">
        {board.tags.length === 0 && (
          <li className="rounded-lg border border-dashed border-neutral-300 p-4 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
            Todavía no hay etiquetas. Crea la primera con el formulario de arriba.
          </li>
        )}
        {board.tags.map((tag) => (
          <TagRow
            key={tag.id}
            boardId={board.id}
            tag={tag}
            usedBy={board.cards.filter((card) => card.tagIds.includes(tag.id)).length}
          />
        ))}
      </ul>
    </Modal>
  )
}

/** Fila de etiqueta: el nombre se guarda al terminar de editar para no ensuciar el historial. */
function TagRow({ boardId, tag, usedBy }: { boardId: string; tag: Tag; usedBy: number }) {
  const updateTag = useKanbanStore((state) => state.updateTag)
  const deleteTag = useKanbanStore((state) => state.deleteTag)
  const [draft, setDraft] = useState(tag.name)

  const save = () => {
    const value = draft.trim()
    if (value && value !== tag.name) updateTag(boardId, tag.id, { name: value })
    else setDraft(tag.name)
  }

  return (
    <li className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 dark:border-neutral-700">
      <TagIcon size={15} className={cn('shrink-0', palette(tag.color).text)} />
      <Input
        aria-label={`Nombre de la etiqueta ${tag.name}`}
        value={draft}
        wrapperClassName="flex-1"
        className="h-8"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            save()
          }
        }}
      />
      <div className="flex items-center gap-1">
        {tagColors.map((option) => (
          <button
            key={option}
            type="button"
            aria-label={`Cambiar el color de ${tag.name} a ${COLOR_NAMES[option]}`}
            title={COLOR_NAMES[option]}
            onClick={() => updateTag(boardId, tag.id, { color: option })}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:ring-1 hover:ring-neutral-400"
          >
            <span className={cn('flex h-4 w-4 items-center justify-center rounded-full', palette(option).swatch)}>
              {tag.color === option && <Check size={11} className="text-white" />}
            </span>
          </button>
        ))}
      </div>
      <span className="w-20 text-right text-xs text-neutral-400 dark:text-neutral-500">
        {usedBy === 0 ? 'Sin uso' : `${usedBy} ${usedBy === 1 ? 'tarjeta' : 'tarjetas'}`}
      </span>
      <Button variant="ghost" size="sm" icon aria-label={`Eliminar etiqueta ${tag.name}`} onClick={() => deleteTag(boardId, tag.id)}>
        <Trash2 size={14} className="text-red-500" />
      </Button>
    </li>
  )
}
