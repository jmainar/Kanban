import { useState } from 'react'
import { Archive, ArchiveRestore, Trash2 } from 'lucide-react'
import type { Board, Card } from '../../types/kanban'
import { useKanbanStore } from '../../store/useKanbanStore'
import { cn } from '../../utils/cn'
import { Badge, EmptyState } from '../ui/Badge'
import { Button } from '../ui/Button'
import { ConfirmDialog, Modal } from '../ui/Modal'
import { TagChip } from '../ui/chips'

type Tab = 'archive' | 'trash'

interface Entry {
  board: Board
  card: Card
}

const TABS: Array<{ id: Tab; label: string; icon: typeof Archive }> = [
  { id: 'archive', label: 'Archivo', icon: Archive },
  { id: 'trash', label: 'Papelera', icon: Trash2 },
]

export function ArchiveTrashModal() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const boards = useKanbanStore((state) => state.boards)
  const [tab, setTab] = useState<Tab>('archive')
  const [confirmEmpty, setConfirmEmpty] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)

  const entries: Entry[] = boards.flatMap((board) =>
    board.cards
      .filter((card) => (tab === 'archive' ? card.archived && card.deletedAt === null : card.deletedAt !== null))
      .map((card) => ({ board, card })),
  )
  // Las más recientes primero
  entries.sort((a, b) => (b.card.updatedAt < a.card.updatedAt ? -1 : 1))

  const archiveCard = useKanbanStore((state) => state.archiveCard)
  const trashCard = useKanbanStore((state) => state.trashCard)
  const restoreCard = useKanbanStore((state) => state.restoreCard)
  const deleteCardPermanently = useKanbanStore((state) => state.deleteCardPermanently)
  const emptyTrashAll = useKanbanStore((state) => state.emptyTrashAll)
  const openCard = useKanbanStore((state) => state.openCard)
  const notify = useKanbanStore((state) => state.notify)

  const trashCount = boards.reduce((sum, board) => sum + board.cards.filter((card) => card.deletedAt !== null).length, 0)

  return (
    <>
      <Modal
        onClose={closeModal}
        title="Archivo y Papelera"
        description="Las tarjetas archivadas se guardan aparte. Las de la papelera se pueden restaurar o eliminar para siempre."
        width="lg"
        footer={
          tab === 'trash' && trashCount > 0 ? (
            <Button variant="danger" size="sm" onClick={() => setConfirmEmpty(true)}>
              <Trash2 size={14} /> Vaciar papelera ({trashCount})
            </Button>
          ) : undefined
        }
      >
        <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id)
                setConfirmingId(null)
              }}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                tab === item.id
                  ? 'border-indigo-500 text-neutral-900 dark:text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200',
              )}
            >
              <item.icon size={15} />
              {item.label}
              {item.id === 'trash' && trashCount > 0 && <span className="text-xs text-neutral-400">({trashCount})</span>}
            </button>
          ))}
        </div>

        {entries.length === 0 ? (
          <div className="py-4">
            <EmptyState
              icon={tab === 'archive' ? <Archive size={28} /> : <Trash2 size={28} />}
              title={tab === 'archive' ? 'No hay tarjetas archivadas' : 'La papelera está vacía'}
              hint={
                tab === 'archive'
                  ? 'Archiva una tarjeta desde su panel para sacarla del tablero sin borrarla.'
                  : 'Las tarjetas que envíes a la papelera aparecerán aquí.'
              }
            />
          </div>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            {entries.map(({ board, card }) => {
              const column = board.columns.find((item) => item.id === card.columnId)
              const confirming = confirmingId === card.id
              return (
                <li
                  key={card.id}
                  className="flex items-center gap-3 rounded-lg border border-neutral-200 px-3 py-2 dark:border-neutral-700"
                >
                  <button
                    type="button"
                    onClick={() => {
                      openCard(card.id)
                      useKanbanStore.getState().setActiveBoard(board.id)
                    }}
                    className="min-w-0 flex-1 cursor-pointer text-left outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                  >
                    <span className="block truncate text-sm font-medium text-neutral-900 dark:text-white">{card.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <Badge className="bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">{board.name}</Badge>
                      {column && <span>{column.title}</span>}
                      {board.tags.filter((tag) => card.tagIds.includes(tag.id)).map((tag) => (
                        <TagChip key={tag.id} tag={tag} />
                      ))}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1" onClick={(event) => event.stopPropagation()}>
                    {tab === 'archive' ? (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            archiveCard(board.id, card.id, false)
                            notify('Tarjeta desarchivada')
                          }}
                        >
                          <ArchiveRestore size={14} /> Desarchivar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Enviar ${card.title} a la papelera`}
                          onClick={() => {
                            trashCard(board.id, card.id)
                            notify('Tarjeta enviada a la papelera', 'info')
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            restoreCard(board.id, card.id)
                            notify('Tarjeta restaurada')
                          }}
                        >
                          <ArchiveRestore size={14} /> Restaurar
                        </Button>
                        {confirming ? (
                          <>
                            <span className="text-xs text-red-600 dark:text-red-400">¿Seguro?</span>
                            <Button
                              variant="danger"
                              size="sm"
                              aria-label={`Confirmar eliminación de ${card.title}`}
                              onClick={() => {
                                deleteCardPermanently(board.id, card.id)
                                setConfirmingId(null)
                                notify('Tarjeta eliminada definitivamente', 'info')
                              }}
                            >
                              Sí, eliminar
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Eliminar ${card.title} definitivamente`}
                            onClick={() => setConfirmingId(card.id)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Modal>

      {confirmEmpty && (
        <ConfirmDialog
          danger
          title="Vaciar papelera"
          message={`Se eliminarán para siempre ${trashCount} ${trashCount === 1 ? 'tarjeta' : 'tarjetas'}. Esta acción no se puede deshacer.`}
          confirmLabel="Vaciar papelera"
          onClose={() => setConfirmEmpty(false)}
          onConfirm={() => {
            emptyTrashAll()
            notify('Papelera vaciada', 'info')
          }}
        />
      )}
    </>
  )
}
