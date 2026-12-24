import { useEffect, useState } from 'react'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { Button } from '../ui/Button'
import { ConfirmDialog, Modal } from '../ui/Modal'
import { Textarea } from '../ui/Input'
import { BoardTemplateModal } from './BoardTemplateModal'
import { ImportExportModal } from './ImportExportModal'
import { ArchiveTrashModal } from './ArchiveTrashModal'
import { TagsModal } from './TagsModal'

/** Abre el modal que esté activo en el store. */
export function Modals() {
  const modal = useKanbanStore((state) => state.modal)
  switch (modal?.name) {
    case 'templates':
      return <BoardTemplateModal />
    case 'importExport':
      return <ImportExportModal />
    case 'archiveTrash':
      return <ArchiveTrashModal />
    case 'tags':
      return <TagsModal />
    case 'deleteBoard':
      return <DeleteBoardDialog />
    case 'deleteColumn':
      return <DeleteColumnDialog key={modal.columnId} columnId={modal.columnId} />
    case 'boardDescription':
      return <BoardDescriptionModal />
    default:
      return null
  }
}

function DeleteBoardDialog() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const deleteBoard = useKanbanStore((state) => state.deleteBoard)
  const board = useKanbanStore(selectActiveBoard)
  if (!board) return null
  return (
    <ConfirmDialog
      danger
      title="Eliminar tablero"
      message={
        <>
          Se eliminará «{board.name}» con sus {board.columns.length} {board.columns.length === 1 ? 'columna' : 'columnas'} y{' '}
          {board.cards.length} {board.cards.length === 1 ? 'tarjeta' : 'tarjetas'}. Puedes deshacerlo con{' '}
          <kbd className="rounded border border-neutral-300 px-1 dark:border-neutral-600">Ctrl+Z</kbd>.
        </>
      }
      confirmLabel="Eliminar tablero"
      onClose={closeModal}
      onConfirm={() => deleteBoard(board.id)}
    />
  )
}

function DeleteColumnDialog({ columnId }: { columnId: string | undefined }) {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const deleteColumn = useKanbanStore((state) => state.deleteColumn)
  const notify = useKanbanStore((state) => state.notify)
  const board = useKanbanStore(selectActiveBoard)
  const column = board?.columns.find((item) => item.id === columnId)
  const others = board ? [...board.columns].sort((a, b) => a.order - b.order).filter((item) => item.id !== columnId) : []
  const [mode, setMode] = useState<'move' | 'trash'>(others.length > 0 ? 'move' : 'trash')
  const [target, setTarget] = useState(others[0]?.id ?? '')

  useEffect(() => {
    if (!column) closeModal()
  }, [column, closeModal])

  if (!board || !column) return null
  const count = board.cards.filter((card) => card.columnId === column.id && card.deletedAt === null).length

  return (
    <Modal
      onClose={closeModal}
      title={`Eliminar la columna «${column.title}»`}
      description={
        count > 0
          ? `La columna tiene ${count} ${count === 1 ? 'tarjeta activa' : 'tarjetas activas'}. ¿Qué hacemos con ${count === 1 ? 'ella' : 'ellas'}?`
          : 'La columna está vacía.'
      }
      width="sm"
      initialFocus={mode === 'move' ? '[data-confirm]' : '[data-cancel]'}
      footer={
        <>
          <button type="button" data-cancel onClick={closeModal} className="h-9 cursor-pointer rounded-lg px-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800">
            Cancelar
          </button>
          <Button
            data-confirm
            variant="danger"
            onClick={() => {
              deleteColumn(board.id, column.id, mode === 'move' && target ? { moveCardsTo: target } : { trashCards: true })
              notify(mode === 'move' && target ? `Columna eliminada. Tarjetas movidas a «${others.find((item) => item.id === target)?.title}»` : 'Columna eliminada. Sus tarjetas están en la papelera', 'info')
              closeModal()
            }}
          >
            Eliminar columna
          </Button>
        </>
      }
    >
      {count > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">Tarjetas de la columna</legend>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-700">
            <input type="radio" name="delete-column-mode" className="accent-indigo-600" checked={mode === 'move'} onChange={() => setMode('move')} disabled={others.length === 0} />
            <span className={others.length === 0 ? 'opacity-50' : undefined}>
              Moverlas a{' '}
              {others.length > 0 && (
                <select
                  aria-label="Columna de destino"
                  value={target}
                  disabled={mode !== 'move'}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => setTarget(event.target.value)}
                  className="h-7 cursor-pointer rounded-md border border-neutral-300 bg-white px-2 text-sm dark:border-neutral-600 dark:bg-neutral-900"
                >
                  {others.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              )}
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-700">
            <input type="radio" name="delete-column-mode" className="accent-indigo-600" checked={mode === 'trash'} onChange={() => setMode('trash')} />
            Enviarlas a la papelera
          </label>
        </fieldset>
      )}
    </Modal>
  )
}

function BoardDescriptionModal() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const updateBoard = useKanbanStore((state) => state.updateBoard)
  const board = useKanbanStore(selectActiveBoard)
  const [description, setDescription] = useState(board?.description ?? '')
  if (!board) return null
  return (
    <Modal
      onClose={closeModal}
      title="Descripción del tablero"
      description="Aparece como nota informativa de este tablero."
      width="md"
      initialFocus="textarea"
      footer={
        <>
          <Button variant="ghost" onClick={closeModal}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              updateBoard(board.id, { description })
              closeModal()
            }}
          >
            Guardar
          </Button>
        </>
      }
    >
      <Textarea
        value={description}
        rows={4}
        maxLength={500}
        placeholder="¿Para qué sirve este tablero?"
        onChange={(event) => setDescription(event.target.value)}
      />
    </Modal>
  )
}
