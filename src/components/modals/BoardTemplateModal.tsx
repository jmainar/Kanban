import { useState } from 'react'
import { Code2, FileText, Heart, Zap } from 'lucide-react'
import type { BoardTemplate } from '../../data/boardTemplates'
import { BOARD_TEMPLATES } from '../../data/boardTemplates'
import { columnAccent } from '../../utils/colors'
import { cn } from '../../utils/cn'
import { useKanbanStore } from '../../store/useKanbanStore'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { Input } from '../ui/Input'

const ICONS: Record<BoardTemplate['id'], typeof Heart> = {
  personal: Heart,
  software: Code2,
  sprint: Zap,
  blank: FileText,
}

export function BoardTemplateModal() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const createBoard = useKanbanStore((state) => state.createBoard)
  const [selected, setSelected] = useState<BoardTemplate['id']>('personal')
  const [name, setName] = useState<string>(BOARD_TEMPLATES[0].name)
  const template = BOARD_TEMPLATES.find((item) => item.id === selected) ?? BOARD_TEMPLATES[0]

  const choose = (id: BoardTemplate['id']) => {
    setSelected(id)
    setName(BOARD_TEMPLATES.find((item) => item.id === id)?.name ?? '')
  }

  return (
    <Modal
      onClose={closeModal}
      title="Nuevo tablero"
      description="Elige una plantilla para empezar. Podrás cambiarlo todo después."
      initialFocus="input"
      footer={
        <>
          <Button variant="ghost" onClick={closeModal}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!name.trim()}
            onClick={() => {
              createBoard(template.id, name)
              closeModal()
            }}
          >
            Crear tablero
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Plantillas" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BOARD_TEMPLATES.map((item) => {
            const ItemIcon = ICONS[item.id]
            const active = item.id === selected
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(item.id)}
                className={cn(
                  'flex cursor-pointer flex-col gap-2 rounded-lg border p-3 text-left transition-colors',
                  active
                    ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500'
                    : 'border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:border-neutral-600 dark:hover:bg-neutral-800/50',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg', active ? 'bg-indigo-600 text-white' : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400')}>
                    <ItemIcon size={16} />
                  </span>
                  <span className="text-sm font-semibold text-neutral-900 dark:text-white">{item.name}</span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">{item.description}</p>
                <div className="flex gap-1" aria-hidden>
                  {item.columns.slice(0, 5).map((column, index) => (
                    <span key={index} className="flex-1 rounded-sm border border-neutral-200 pt-0.5 dark:border-neutral-700">
                      <span className={cn('block h-1 rounded-t-sm', columnAccent(column.color))} />
                    </span>
                  ))}
                </div>
              </button>
            )
          })}
        </div>

        <Input
          label="Nombre del tablero"
          value={name}
          maxLength={80}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && name.trim()) {
              createBoard(template.id, name)
              closeModal()
            }
          }}
        />
      </div>
    </Modal>
  )
}
