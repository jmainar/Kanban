import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useKanbanStore, type ToastKind } from '../../store/useKanbanStore'

const ICONS: Record<ToastKind, ReactNode> = {
  success: <CheckCircle2 size={16} className="text-green-500" />,
  info: <Info size={16} className="text-blue-500" />,
  error: <AlertCircle size={16} className="text-red-500" />,
}

/** Muestra las notificaciones efímeras del store. */
export function Toaster() {
  const toasts = useKanbanStore((state) => state.toasts)
  const dismiss = useKanbanStore((state) => state.dismissToast)

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-1/2 z-[60] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto flex w-full animate-[fade-in_150ms_ease-out] items-center gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        >
          {ICONS[item.kind]}
          <span className="flex-1">{item.message}</span>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Cerrar notificación"
            className="cursor-pointer rounded p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
