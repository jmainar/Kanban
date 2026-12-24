import { useEffect, useRef, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  CalendarDays,
  CalendarX,
  Check,
  Copy,
  Columns3,
  MoreHorizontal,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react'
import type { Board, Card, Priority } from '../../types/kanban'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'
import { useOverlayClose } from '../ui/Modal'
import { PRIORITY_LABELS, formatLongDate, upcomingWeekend } from '../../utils/filters'
import { PRIORITY_OPTIONS } from '../../utils/colors'
import { cardToMarkdown, copyToClipboard } from '../../utils/markdown'
import { isoDatePlusDays } from '../../utils/ids'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { ConfirmDialog } from '../ui/Modal'
import { Dropdown } from '../ui/Dropdown'
import { Popover } from '../ui/Dropdown'
import { Input, Select } from '../ui/Input'
import { DueChip, TagChip } from '../ui/chips'
import { MarkdownEditor } from './MarkdownEditor'
import { SubtaskList } from './SubtaskList'

/** Opciones de «Programar» para la fecha límite. */
function getSchedulePresets(): Array<{ label: string; date: string }> {
  const now = new Date()
  return [
    { label: 'Hoy', date: isoDatePlusDays(0) },
    { label: 'Mañana', date: isoDatePlusDays(1) },
    { label: 'En 3 días', date: isoDatePlusDays(3) },
    { label: 'En 1 semana', date: isoDatePlusDays(7) },
    { label: 'Este fin de semana', date: upcomingWeekend(now) },
  ]
}

export function CardDrawer() {
  const cardId = useKanbanStore((state) => state.activeCardId)
  const board = useKanbanStore(selectActiveBoard)
  const closeCard = useKanbanStore((state) => state.closeCard)
  const card = board?.cards.find((item) => item.id === cardId)

  // Si la tarjeta deja de existir (se borró o se deshizo su creación), se cierra el panel.
  useEffect(() => {
    if (cardId && !card) closeCard()
  }, [cardId, card, closeCard])

  if (!board || !card) return null
  return <DrawerPanel key={card.id} board={board} card={card} />
}

function DrawerPanel({ board, card }: { board: Board; card: Card }) {
  const closeCard = useKanbanStore((state) => state.closeCard)
  const updateCard = useKanbanStore((state) => state.updateCard)
  const moveCard = useKanbanStore((state) => state.moveCard)
  const archiveCard = useKanbanStore((state) => state.archiveCard)
  const trashCard = useKanbanStore((state) => state.trashCard)
  const restoreCard = useKanbanStore((state) => state.restoreCard)
  const deleteCardPermanently = useKanbanStore((state) => state.deleteCardPermanently)
  const duplicateCard = useKanbanStore((state) => state.duplicateCard)
  const openModal = useKanbanStore((state) => state.openModal)
  const notify = useKanbanStore((state) => state.notify)
  const [title, setTitle] = useState(card.title)
  const [description, setDescription] = useState(card.description)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const schedulePresets = getSchedulePresets()
  useOverlayClose(closeCard)

  // Al crear una tarjeta con `N`, el título queda enfocado y seleccionado para escribir directamente.
  useEffect(() => {
    if (!useKanbanStore.getState().consumeTitleFocus()) return
    const element = titleRef.current
    if (!element) return
    element.focus()
    element.select()
  }, [])

  // Título y descripción se guardan con una pequeña pausa para no saturar el historial.
  useDebouncedSave(title, (value) => updateCard(board.id, card.id, { title: value }))
  useDebouncedSave(description, (value) => updateCard(board.id, card.id, { description: value }))

  useEffect(() => setTitle(card.title), [card.title])
  useEffect(() => setDescription(card.description), [card.description])

  const setTags = (tagIds: string[]) => updateCard(board.id, card.id, { tagIds })
  const schedule = (date: string | null) => updateCard(board.id, card.id, { dueDate: date })
  const setSubtasks = (subtasks: Card['subtasks']) => updateCard(board.id, card.id, { subtasks })
  const columns = [...board.columns].sort((a, b) => a.order - b.order)
  const inTrash = card.deletedAt !== null

  const copyMarkdown = async () => {
    const ok = await copyToClipboard(cardToMarkdown(card, board))
    notify(ok ? 'Tarjeta copiada como Markdown' : 'No se pudo copiar al portapapeles', ok ? 'success' : 'error')
  }

  const actions = [
    {
      label: 'Duplicar',
      icon: <Copy size={15} />,
      onSelect: () => {
        const id = duplicateCard(board.id, card.id)
        notify('Tarjeta duplicada')
        useKanbanStore.getState().openCard(id)
      },
    },
    { label: 'Copiar como Markdown', icon: <Copy size={15} />, onSelect: copyMarkdown },
    inTrash
      ? { label: 'Restaurar', icon: <ArchiveRestore size={15} />, onSelect: () => restoreCard(board.id, card.id) }
      : card.archived
        ? { label: 'Desarchivar', icon: <ArchiveRestore size={15} />, onSelect: () => archiveCard(board.id, card.id, false) }
        : { label: 'Archivar', icon: <Archive size={15} />, onSelect: () => archiveCard(board.id, card.id, true) },
    inTrash
      ? { label: 'Eliminar definitivamente', icon: <Trash2 size={15} />, danger: true, onSelect: () => setConfirmDelete(true) }
      : { label: 'Enviar a la papelera', icon: <Trash2 size={15} />, danger: true, onSelect: () => trashCard(board.id, card.id) },
  ]

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-neutral-950/30 backdrop-blur-[1px] dark:bg-black/50"
        onClick={closeCard}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Detalles de la tarjeta ${card.title}`}
        tabIndex={-1}
        className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[720px] animate-slide-in flex-col border-l border-neutral-200 bg-white text-neutral-800 shadow-2xl outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
      >
        <header className="flex items-center gap-2 border-b border-neutral-200 px-5 py-3 dark:border-neutral-800">
          <Columns3 size={15} className="shrink-0 text-neutral-400" />
          <Select
            bare
            aria-label="Mover a la columna"
            value={card.columnId}
            disabled={inTrash}
            onChange={(event) => moveCard(board.id, card.id, event.target.value, Number.MAX_SAFE_INTEGER)}
            className="h-7 min-w-36 border-transparent bg-transparent text-sm font-medium text-neutral-600 hover:bg-neutral-100 disabled:opacity-60 dark:text-neutral-300 dark:hover:bg-neutral-800 [&>option]:bg-white dark:[&>option]:bg-neutral-900"
          >
            {columns.map((column) => (
              <option key={column.id} value={column.id}>
                {column.title}
              </option>
            ))}
          </Select>

          {inTrash ? (
            <span className="rounded-full bg-red-500/10 px-2 py-0.5 text-xs font-medium text-red-700 dark:text-red-300">En la papelera</span>
          ) : card.archived ? (
            <span className="rounded-full bg-neutral-500/10 px-2 py-0.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">Archivada</span>
          ) : null}

          <div className="ml-auto flex items-center gap-0.5">
            {!inTrash && (
              <Button
                variant="ghost"
                size="sm"
                icon
                aria-label={card.archived ? 'Desarchivar' : 'Archivar'}
                title={card.archived ? 'Desarchivar' : 'Archivar'}
                onClick={() => {
                  archiveCard(board.id, card.id, !card.archived)
                  notify(card.archived ? 'Tarjeta desarchivada' : 'Tarjeta archivada', 'info')
                }}
              >
                {card.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              </Button>
            )}
            <Dropdown
              label="Más acciones"
              trigger={(props) => (
                <Button variant="ghost" size="sm" icon aria-label="Más acciones" {...props}>
                  <MoreHorizontal size={16} />
                </Button>
              )}
              items={actions}
            />
            <Button variant="ghost" size="sm" icon aria-label="Cerrar tarjeta" title="Cerrar (Esc)" onClick={closeCard}>
              <X size={16} />
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <textarea
            ref={titleRef}
            value={title}
            aria-label="Título de la tarjeta"
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Sin título"
            rows={1}
            onInput={(event) => {
              const element = event.currentTarget
              element.style.height = 'auto'
              element.style.height = `${element.scrollHeight}px`
            }}
            className="field-sizing-content w-full resize-none overflow-hidden bg-transparent text-xl leading-snug font-semibold text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-white"
          />

          <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <div className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-xs font-medium text-neutral-500 dark:text-neutral-400">Prioridad</span>
              <Select
                aria-label="Prioridad"
                value={card.priority}
                onChange={(event) => updateCard(board.id, card.id, { priority: event.target.value as Priority })}
                className="h-8 flex-1 text-sm"
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {PRIORITY_LABELS[option.value]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-xs font-medium text-neutral-500 dark:text-neutral-400">Fecha límite</span>
              <Popover
                align="start"
                className="w-64"
                trigger={(props) => (
                  <button
                    type="button"
                    {...props}
                    className={cn(
                      'inline-flex h-8 min-w-36 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm',
                      'border-neutral-300 text-neutral-700 hover:border-neutral-400 dark:border-neutral-700 dark:text-neutral-200 dark:hover:border-neutral-600',
                    )}
                  >
                    <CalendarDays size={14} className="text-neutral-400" />
                    {card.dueDate ? (
                      <DueChip dueDate={card.dueDate} className="px-1" />
                    ) : (
                      <span className="text-neutral-400 dark:text-neutral-500">Programar</span>
                    )}
                  </button>
                )}
              >
                {(close) => (
                  <div className="flex flex-col gap-2 p-1.5">
                    <p className="px-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">Programar</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {schedulePresets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            schedule(preset.date)
                            close()
                          }}
                          className={cn(
                            'cursor-pointer rounded-md border px-2 py-1.5 text-left text-sm',
                            'border-neutral-200 text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800',
                            card.dueDate === preset.date && 'border-indigo-500 bg-indigo-500/10',
                          )}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <Input
                      type="date"
                      label="Elegir una fecha"
                      value={card.dueDate ?? ''}
                      onChange={(event) => schedule(event.target.value || null)}
                      wrapperClassName="px-1"
                    />
                    <button
                      type="button"
                      disabled={card.dueDate === null}
                      onClick={() => {
                        schedule(null)
                        close()
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-neutral-600 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-neutral-800"
                    >
                      <CalendarX size={15} className="text-neutral-400" /> Programar para más tarde
                    </button>
                  </div>
                )}
              </Popover>
            </div>

            <div className="flex items-start gap-2">
              <span className="w-16 shrink-0 pt-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">Etiquetas</span>
              <Popover
                align="start"
                className="w-64"
                trigger={(props) => (
                  <button
                    type="button"
                    {...props}
                    aria-label="Editar etiquetas"
                    className="flex h-8 min-w-36 cursor-pointer flex-wrap items-center gap-1 rounded-lg border border-neutral-300 px-2 text-left hover:border-neutral-400 dark:border-neutral-700 dark:hover:border-neutral-600"
                  >
                    <TagIcon size={14} className="shrink-0 text-neutral-400" />
                    {board.tags.filter((tag) => card.tagIds.includes(tag.id)).length === 0 ? (
                      <span className="text-sm text-neutral-400 dark:text-neutral-500">Añadir etiqueta</span>
                    ) : (
                      board.tags
                        .filter((tag) => card.tagIds.includes(tag.id))
                        .map((tag) => <TagChip key={tag.id} tag={tag} />)
                    )}
                  </button>
                )}
              >
                {() => (
                  <div className="flex flex-col p-1">
                    <p className="px-2 py-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">Etiquetas del tablero</p>
                    {board.tags.length === 0 && (
                      <p className="px-2 py-2 text-sm text-neutral-500 dark:text-neutral-400">Todavía no hay etiquetas.</p>
                    )}
                    {board.tags.map((tag) => {
                      const checked = card.tagIds.includes(tag.id)
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          role="option"
                          aria-selected={checked}
                          onClick={() =>
                            setTags(checked ? card.tagIds.filter((id) => id !== tag.id) : [...card.tagIds, tag.id])
                          }
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800"
                        >
                          <span className={cn('flex h-4 w-4 items-center justify-center rounded border', checked ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-neutral-300 dark:border-neutral-600')}>
                            {checked && <Check size={12} />}
                          </span>
                          <TagChip tag={tag} />
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      onClick={() => openModal({ name: 'tags' })}
                      className="mt-1 cursor-pointer rounded-md border-t border-neutral-200 px-2 py-1.5 text-left text-sm text-indigo-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-indigo-400 dark:hover:bg-neutral-800"
                    >
                      Gestionar etiquetas…
                    </button>
                  </div>
                )}
              </Popover>
            </div>
          </div>

          <div className="mt-6">
            <MarkdownEditor value={description} onChange={setDescription} />
          </div>

          <div className="mt-6">
            <SubtaskList subtasks={card.subtasks} onChange={setSubtasks} />
          </div>

          <p className="mt-8 text-xs text-neutral-400 dark:text-neutral-500">
            Creada el {formatLongDate(card.createdAt.slice(0, 10))} · Última edición el {formatLongDate(card.updatedAt.slice(0, 10))}
          </p>
        </div>
      </aside>

      {confirmDelete && (
        <ConfirmDialog
          danger
          title="Eliminar definitivamente"
          message={
            <>
              La tarjeta «{card.title}» se eliminará para siempre. Esta acción no se puede deshacer desde la papelera.
            </>
          }
          confirmLabel="Eliminar para siempre"
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteCardPermanently(board.id, card.id)
            notify('Tarjeta eliminada definitivamente', 'info')
          }}
        />
      )}
    </>
  )
}
