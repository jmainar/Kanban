import { useEffect } from 'react'
import { Plus } from 'lucide-react'
import { useKanbanStore, selectActiveBoard } from './store/useKanbanStore'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import { Sidebar } from './components/layout/Sidebar'
import { TopBar } from './components/layout/TopBar'
import { BoardView } from './components/board/BoardView'
import { ListView } from './components/list/ListView'
import { CardDrawer } from './components/drawer/CardDrawer'
import { Modals } from './components/modals/Modals'
import { CommandPalette } from './components/modals/CommandPalette'
import { Toaster } from './components/ui/Toast'
import { EmptyState } from './components/ui/Badge'
import { Button } from './components/ui/Button'

export default function App() {
  const theme = useKanbanStore((state) => state.theme)
  const view = useKanbanStore((state) => state.view)
  const board = useKanbanStore(selectActiveBoard)
  const openModal = useKanbanStore((state) => state.openModal)

  useKeyboardShortcuts()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.style.colorScheme = theme
  }, [theme])

  return (
    <div className="flex h-full overflow-hidden bg-neutral-100 text-neutral-800 dark:bg-neutral-950 dark:text-neutral-200">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="relative min-h-0 flex-1">
          {board ? (
            view === 'board' ? (
              <BoardView key={board.id} />
            ) : (
              <ListView key={board.id} />
            )
          ) : (
            <div className="h-full p-6">
              <EmptyState
                icon={<Plus size={28} />}
                title="Crea tu primer tablero"
                hint="Elige una plantilla para empezar a organizar tus tareas."
                action={
                  <Button variant="primary" onClick={() => openModal({ name: 'templates' })}>
                    <Plus size={16} /> Nuevo tablero
                  </Button>
                }
              />
            </div>
          )}
        </main>
      </div>
      <CardDrawer />
      <CommandPalette />
      <Modals />
      <Toaster />
    </div>
  )
}
