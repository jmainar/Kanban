import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Archive,
  ArrowDownUp,
  Columns3,
  KanbanSquare,
  LayoutList,
  Moon,
  Plus,
  Search,
  Sun,
  Tag as TagIcon,
  Undo2,
  Redo2,
  CornerDownLeft,
  Inbox,
} from 'lucide-react'
import type { BoardViewMode } from '../../types/kanban'
import { useKanbanStore } from '../../store/useKanbanStore'
import { normalizeSearch } from '../../utils/search'
import { useOverlayClose } from '../ui/Modal'
import { Kbd } from '../ui/Badge'
import { cn } from '../../utils/cn'

interface Command {
  id: string
  group: 'Tarjetas' | 'Tableros' | 'Acciones'
  label: string
  hint?: string
  icon?: ReactNode
  run: () => void
}

/** Búsqueda rápida de tarjetas, tableros y acciones. Se abre con `Ctrl/Cmd + K`. */
export function CommandPalette() {
  const open = useKanbanStore((state) => state.commandOpen)
  if (!open) return null
  return <Palette />
}

function Palette() {
  const state = useKanbanStore()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const close = () => state.setCommandOpen(false)
  useOverlayClose(close)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands = useMemo<Command[]>(() => {
    const items: Command[] = []
    state.boards.forEach((board) => {
      items.push({
        id: `board:${board.id}`,
        group: 'Tableros',
        label: board.name,
        hint: board.id === state.activeBoardId ? 'Tablero actual' : `${board.cards.length} tarjetas`,
        icon: <Columns3 size={15} />,
        run: () => state.setActiveBoard(board.id),
      })
      board.cards
        .filter((card) => card.deletedAt === null)
        .forEach((card) => {
          const column = board.columns.find((c) => c.id === card.columnId)
          items.push({
            id: `card:${board.id}:${card.id}`,
            group: 'Tarjetas',
            label: card.title,
            hint: [board.name, column?.title].filter(Boolean).join(' · '),
            icon: <span className="block h-2 w-2 rounded-sm bg-neutral-400 dark:bg-neutral-500" />,
            run: () => {
              state.setActiveBoard(board.id)
              state.openCard(card.id)
            },
          })
        })
    })
    const view: BoardViewMode = state.view === 'board' ? 'list' : 'board'
    const light = state.theme === 'dark'
    items.push(
      { id: 'new-board', group: 'Acciones', label: 'Nuevo tablero…', icon: <Plus size={15} />, run: () => state.openModal({ name: 'templates' }) },
      {
        id: 'new-card',
        group: 'Acciones',
        label: 'Nueva tarjeta en este tablero',
        hint: 'N',
        icon: <Plus size={15} />,
        run: () => {
          state.createQuickCard()
        },
      },
      { id: 'toggle-view', group: 'Acciones', label: `Cambiar a vista ${view === 'board' ? 'Tablero' : 'Lista'}`, icon: view === 'board' ? <KanbanSquare size={15} /> : <LayoutList size={15} />, run: () => state.setView(view) },
      { id: 'toggle-theme', group: 'Acciones', label: `Cambiar a tema ${light ? 'claro' : 'oscuro'}`, icon: light ? <Sun size={15} /> : <Moon size={15} />, run: () => state.toggleTheme() },
      { id: 'export', group: 'Acciones', label: 'Exportar / Importar JSON…', icon: <ArrowDownUp size={15} />, run: () => state.openModal({ name: 'importExport' }) },
      { id: 'archive', group: 'Acciones', label: 'Abrir Archivo y Papelera', icon: <Archive size={15} />, run: () => state.openModal({ name: 'archiveTrash' }) },
      { id: 'tags', group: 'Acciones', label: 'Gestionar etiquetas…', icon: <TagIcon size={15} />, run: () => state.openModal({ name: 'tags' }) },
      {
        id: 'undo',
        group: 'Acciones',
        label: 'Deshacer',
        hint: state.past.length ? `${state.past.length} en el historial` : 'Nada que deshacer',
        icon: <Undo2 size={15} />,
        run: () => state.undo(),
      },
      {
        id: 'redo',
        group: 'Acciones',
        label: 'Rehacer',
        hint: state.future.length ? `${state.future.length} en el historial` : 'Nada que rehacer',
        icon: <Redo2 size={15} />,
        run: () => state.redo(),
      },
    )
    return items
  }, [state])

  const results = useMemo(() => {
    const q = normalizeSearch(query)
    if (!q) return commands
    return commands.filter((command) => normalizeSearch(command.label).includes(q) || normalizeSearch(command.hint ?? '').includes(q))
  }, [commands, query])

  useEffect(() => setActiveIndex(0), [query])

  const runAt = (index: number) => {
    const command = results[index]
    if (!command) return
    close()
    command.run()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-neutral-950/50 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div
        role="dialog"
        aria-label="Paleta de comandos"
        className="flex w-full max-w-xl animate-pop-in flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl dark:border-neutral-700 dark:bg-neutral-900"
      >
        <div className="flex items-center gap-2.5 border-b border-neutral-200 px-4 dark:border-neutral-800">
          <Search size={16} className="shrink-0 text-neutral-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => Math.min(index + 1, results.length - 1))
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                runAt(activeIndex)
              }
            }}
            placeholder="Busca tarjetas, tableros o acciones…"
            aria-label="Buscar en la paleta de comandos"
            className="h-12 w-full bg-transparent text-sm text-neutral-900 outline-none placeholder:text-neutral-400 dark:text-white"
          />
          <Kbd>Esc</Kbd>
        </div>

        <div ref={listRef} className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Inbox size={24} className="text-neutral-400" />
              <p className="text-sm text-neutral-500 dark:text-neutral-400">Sin resultados para «{query}»</p>
            </div>
          ) : (
            results.map((command, index) => {
              const previous = results[index - 1]
              const active = index === activeIndex
              return (
                <div key={command.id}>
                  {(!previous || previous.group !== command.group) && (
                    <p className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">{command.group}</p>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseMove={() => activeIndex !== index && setActiveIndex(index)}
                    onClick={() => runAt(index)}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm',
                      active ? 'bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-white' : 'text-neutral-700 dark:text-neutral-200',
                    )}
                  >
                    <span className="shrink-0 text-neutral-500 dark:text-neutral-400">{command.icon}</span>
                    <span className="min-w-0 flex-1 truncate">{command.label}</span>
                    {command.hint && <span className="shrink-0 text-xs text-neutral-400 dark:text-neutral-500">{command.hint}</span>}
                    {active && <CornerDownLeft size={13} className="shrink-0 text-neutral-400" />}
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-neutral-200 px-4 py-2 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> Navegar
          </span>
          <span className="flex items-center gap-1">
            <Kbd>Enter</Kbd> Abrir
          </span>
        </div>
      </div>
    </div>
  )
}
