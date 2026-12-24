import { useEffect, useRef, type ReactNode } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { cn } from '../../utils/cn'
import { pushOverlay, removeOverlay } from '../../utils/overlayStack'

/** Registra un elemento en la pila para que `Esc` lo cierre. */
export function useOverlayClose(onClose: () => void, active = true): void {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!active) return
    const id = Symbol('overlay')
    pushOverlay(id, () => onCloseRef.current())
    return () => removeOverlay(id)
  }, [active])
}

const WIDTHS = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
} as const

export interface ModalProps {
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: keyof typeof WIDTHS
  /** Selector del elemento que recibe el foco al abrirse */
  initialFocus?: string
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ onClose, title, description, children, footer, width = 'md', initialFocus }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  useOverlayClose(onClose)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const target = (initialFocus && dialogRef.current?.querySelector<HTMLElement>(initialFocus)) || dialogRef.current
    target?.focus()
    return () => previous?.focus?.()
  }, [initialFocus])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !dialogRef.current) return
    const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null,
    )
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-left shadow-2xl outline-none dark:border-neutral-700 dark:bg-neutral-900',
          WIDTHS[width],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 px-5 py-4 dark:border-neutral-800">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-neutral-200 px-5 py-3 dark:border-neutral-800">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = false,
  children,
}: {
  onClose: () => void
  onConfirm: () => void
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  children?: ReactNode
}) {
  return (
    <Modal
      onClose={onClose}
      title={title}
      width="sm"
      initialFocus={danger ? '[data-cancel]' : '[data-confirm]'}
      footer={
        <>
          <button
            type="button"
            data-cancel
            onClick={onClose}
            className="h-9 cursor-pointer rounded-lg px-3 text-sm font-medium text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            data-confirm
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className={cn(
              'h-9 cursor-pointer rounded-lg px-3 text-sm font-medium text-white shadow-sm',
              danger ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500',
            )}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-sm text-neutral-600 dark:text-neutral-300">{message}</div>
      {children && <div className="mt-4">{children}</div>}
    </Modal>
  )
}
