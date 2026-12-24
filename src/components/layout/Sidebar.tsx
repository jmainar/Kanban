import { Archive, ArrowDownUp, Columns3, PanelLeftClose, PanelLeftOpen, Plus, Sun, Moon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useKanbanStore } from '../../store/useKanbanStore'
import { cn } from '../../utils/cn'
import { Kbd } from '../ui/Badge'

function RailButton({ label, onClick, active = false, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active || undefined}
      className={cn(
        'flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors',
        active
          ? 'bg-neutral-200 text-neutral-900 dark:bg-neutral-700 dark:text-white'
          : 'text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100',
      )}
    >
      {children}
    </button>
  )
}

/** Botón que alterna entre el tema oscuro (por defecto) y el claro. */
export function ThemeToggle() {
  const theme = useKanbanStore((state) => state.theme)
  const toggleTheme = useKanbanStore((state) => state.toggleTheme)
  const next = theme === 'dark' ? 'claro' : 'oscuro'
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Cambiar a tema ${next}`}
      title={`Cambiar a tema ${next}`}
      className="flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      <span className="flex-1 text-left">Tema {next}</span>
    </button>
  )
}

/** Versión compacta del toggle de tema para la barra lateral plegada. */
function RailThemeToggle() {
  const theme = useKanbanStore((state) => state.theme)
  const toggleTheme = useKanbanStore((state) => state.toggleTheme)
  const next = theme === 'dark' ? 'claro' : 'oscuro'
  return (
    <RailButton label={`Cambiar a tema ${next}`} onClick={toggleTheme}>
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </RailButton>
  )
}

export function Sidebar() {
  const collapsed = useKanbanStore((state) => state.sidebarCollapsed)
  const toggleSidebar = useKanbanStore((state) => state.toggleSidebar)
  const boards = useKanbanStore((state) => state.boards)
  const activeBoardId = useKanbanStore((state) => state.activeBoardId)
  const setActiveBoard = useKanbanStore((state) => state.setActiveBoard)
  const openModal = useKanbanStore((state) => state.openModal)
  const setCommandOpen = useKanbanStore((state) => state.setCommandOpen)

  const actions = [
    { label: 'Nuevo tablero', icon: <Plus size={16} />, onClick: () => openModal({ name: 'templates' }) },
    { label: 'Archivo y Papelera', icon: <Archive size={16} />, onClick: () => openModal({ name: 'archiveTrash' }) },
    { label: 'Exportar / Importar JSON', icon: <ArrowDownUp size={16} />, onClick: () => openModal({ name: 'importExport' }) },
  ]

  return (
    <aside
      aria-label="Barra lateral"
      className={cn(
        'flex h-full shrink-0 flex-col border-r border-neutral-200 bg-white transition-[width] duration-200 ease-out dark:border-neutral-800 dark:bg-neutral-900',
        collapsed ? 'w-14' : 'w-64',
      )}
    >
      <div className={cn('flex h-12 shrink-0 items-center gap-2 border-b border-neutral-200 px-2 dark:border-neutral-800', !collapsed && 'px-3')}>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Columns3 size={16} />
        </div>
        {!collapsed && <span className="flex-1 text-sm font-semibold text-neutral-900 dark:text-white">Kanban</span>}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
          title={collapsed ? 'Mostrar barra lateral' : 'Ocultar barra lateral'}
          className={cn(
            'flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100',
            collapsed && 'ml-auto mr-1',
          )}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {collapsed ? (
        <nav className="flex flex-1 flex-col items-center gap-1 overflow-y-auto py-2" aria-label="Tableros">
          {boards.slice(0, 8).map((board) => (
            <button
              key={board.id}
              type="button"
              onClick={() => setActiveBoard(board.id)}
              aria-label={`Abrir tablero ${board.name}`}
              title={board.name}
              aria-current={board.id === activeBoardId ? 'page' : undefined}
              className={cn(
                'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-xs font-semibold uppercase transition-colors',
                board.id === activeBoardId
                  ? 'bg-indigo-600 text-white'
                  : 'bg-neutral-200 text-neutral-600 hover:bg-neutral-300/70 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700',
              )}
            >
              {board.name.charAt(0)}
            </button>
          ))}
          <div className="my-1 h-px w-6 bg-neutral-200 dark:bg-neutral-800" />
          {actions.map((action) => (
            <RailButton key={action.label} label={action.label} onClick={action.onClick}>
              {action.icon}
            </RailButton>
          ))}
          <div className="mt-auto flex flex-col items-center gap-1">
            <RailButton label="Paleta de comandos (Ctrl+K)" onClick={() => setCommandOpen(true)}>
              <span className="text-[10px] font-semibold">⌘K</span>
            </RailButton>
            <RailThemeToggle />
          </div>
        </nav>
      ) : (
        <>
          <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Tableros">
            <p className="px-2 pb-1 text-[11px] font-semibold tracking-wider text-neutral-400 uppercase dark:text-neutral-500">Tableros</p>
            {boards.length === 0 && (
              <p className="px-2 py-2 text-xs text-neutral-500 dark:text-neutral-400">Todavía no hay tableros.</p>
            )}
            <ul className="flex flex-col gap-0.5">
              {boards.map((board) => {
                const active = board.id === activeBoardId
                return (
                  <li key={board.id}>
                    <button
                      type="button"
                      onClick={() => setActiveBoard(board.id)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-sm transition-colors',
                        active
                          ? 'bg-neutral-200/80 font-medium text-neutral-900 dark:bg-neutral-800 dark:text-white'
                          : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-semibold uppercase',
                          active ? 'bg-indigo-600 text-white' : 'bg-neutral-200 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-300',
                        )}
                      >
                        {board.name.charAt(0)}
                      </span>
                      <span className="truncate">{board.name}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </nav>

          <div className="flex flex-col gap-0.5 border-t border-neutral-200 px-2 py-2 dark:border-neutral-800">
            {actions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
              >
                {action.icon}
                {action.label}
              </button>
            ))}
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="mt-1 flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 px-2.5 text-xs text-neutral-500 hover:border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
            >
              <span className="flex-1 text-left">Buscar y comandos</span>
              <Kbd>Ctrl</Kbd>
              <Kbd>K</Kbd>
            </button>
          </div>
        </>
      )}
    </aside>
  )
}
