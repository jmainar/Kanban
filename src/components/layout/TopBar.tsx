import type { ReactNode } from 'react'
import { KanbanSquare, LayoutList, MoreHorizontal, PanelLeft, Pencil, Redo2, Search, Tag as TagIcon, Trash2, Undo2, X } from 'lucide-react'
import type { BoardViewMode } from '../../types/kanban'
import { selectActiveBoard, selectCanRedo, selectCanUndo, useKanbanStore } from '../../store/useKanbanStore'
import { Button } from '../ui/Button'
import { InlineEdit } from '../ui/InlineEdit'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Dropdown } from '../ui/Dropdown'
import { FilterPopover } from './FilterPopover'

const VIEW_OPTIONS: Array<{ value: BoardViewMode; label: string; icon: ReactNode }> = [
  { value: 'board', label: 'Tablero', icon: <KanbanSquare size={14} /> },
  { value: 'list', label: 'Lista', icon: <LayoutList size={14} /> },
]

/** Barra superior: nombre del tablero, vista, búsqueda, filtros y deshacer/rehacer. */
export function TopBar() {
  const board = useKanbanStore(selectActiveBoard)
  const view = useKanbanStore((state) => state.view)
  const setView = useKanbanStore((state) => state.setView)
  const search = useKanbanStore((state) => state.search)
  const setSearch = useKanbanStore((state) => state.setSearch)
  const canUndo = useKanbanStore(selectCanUndo)
  const canRedo = useKanbanStore(selectCanRedo)
  const undo = useKanbanStore((state) => state.undo)
  const redo = useKanbanStore((state) => state.redo)
  const toggleSidebar = useKanbanStore((state) => state.toggleSidebar)
  const sidebarCollapsed = useKanbanStore((state) => state.sidebarCollapsed)
  const updateBoard = useKanbanStore((state) => state.updateBoard)
  const openModal = useKanbanStore((state) => state.openModal)

  return (
    // `backdrop-blur` crea un contexto de apilamiento propio: la cabecera necesita `z-30` para que
    // sus desplegables (opciones, filtros) queden por encima de <main> y por debajo de paneles y modales.
    <header className="relative z-30 flex h-12 shrink-0 items-center gap-2 border-b border-neutral-200 bg-white/80 px-3 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
      <Button
        variant="ghost"
        icon
        aria-label={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
        title={sidebarCollapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
        onClick={toggleSidebar}
      >
        <PanelLeft size={17} />
      </Button>

      {board && (
        <>
          <InlineEdit
            className="min-w-0 max-w-56 flex-1 sm:flex-none"
            ariaLabel="nombre del tablero"
            value={board.name}
            onSave={(name) => updateBoard(board.id, { name })}
          >
            <h1 className="truncate text-sm font-semibold text-neutral-900 dark:text-white" title={board.description || undefined}>
              {board.name}
            </h1>
          </InlineEdit>

          <Dropdown
            label="Opciones del tablero"
            align="start"
            trigger={(props) => (
              <Button variant="ghost" size="sm" icon aria-label="Opciones del tablero" {...props}>
                <MoreHorizontal size={16} />
              </Button>
            )}
            items={[
              { label: 'Editar descripción', icon: <Pencil size={15} />, onSelect: () => openModal({ name: 'boardDescription' }) },
              { label: 'Gestionar etiquetas', icon: <TagIcon size={15} />, onSelect: () => openModal({ name: 'tags' }) },
              { label: 'Eliminar tablero', icon: <Trash2 size={15} />, danger: true, onSelect: () => openModal({ name: 'deleteBoard' }) },
            ]}
          />
        </>
      )}

      <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
        <SegmentedControl label="Vista" value={view} options={VIEW_OPTIONS} onChange={setView} className="hidden sm:inline-flex" />

        <div className="relative w-36 sm:w-56">
          <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar tarjetas…"
            aria-label="Buscar tarjetas"
            className="h-8 w-full rounded-lg border border-neutral-300 bg-white pr-7 pl-8 text-sm text-neutral-900 outline-none transition-colors placeholder:text-neutral-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-500 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-1.5 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <FilterPopover />

        <Button
          variant="ghost"
          size="sm"
          icon
          aria-label="Gestionar etiquetas"
          title="Gestionar etiquetas"
          onClick={() => openModal({ name: 'tags' })}
        >
          <TagIcon size={16} />
        </Button>

        <div className="flex items-center gap-0.5">
          <Button variant="ghost" size="sm" icon aria-label="Deshacer" title="Deshacer (Ctrl+Z)" disabled={!canUndo} onClick={undo}>
            <Undo2 size={16} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon
            aria-label="Rehacer"
            title="Rehacer (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={redo}
          >
            <Redo2 size={16} />
          </Button>
        </div>
      </div>
    </header>
  )
}
