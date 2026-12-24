import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '../../utils/cn'
import { useOverlayClose } from './Modal'

export interface PopoverProps {
  /** Función que renderiza el botón que abre el popover */
  trigger: (props: { onClick: () => void; 'aria-expanded': boolean }) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'start' | 'end' | 'center'
  className?: string
}

/** Capa flotante anclada a su botón. Se cierra con `Esc` o al hacer clic fuera. */
export function Popover({ trigger, children, align = 'end', className }: PopoverProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  useOverlayClose(() => setOpen(false), open)

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative inline-flex">
      {trigger({ onClick: () => setOpen((value) => !value), 'aria-expanded': open })}
      {open && (
        <div
          role="dialog"
          className={cn(
            'absolute top-full z-40 mt-1 min-w-44 overflow-hidden rounded-lg border border-neutral-200 bg-white p-1 shadow-xl dark:border-neutral-700 dark:bg-neutral-900',
            align === 'end' && 'right-0',
            align === 'start' && 'left-0',
            align === 'center' && 'left-1/2 -translate-x-1/2',
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export interface DropdownItem {
  label: string
  icon?: ReactNode
  hint?: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
  /** Muestra una marca de verificación a la derecha */
  checked?: boolean
}

export interface DropdownProps {
  trigger: PopoverProps['trigger']
  items: DropdownItem[]
  align?: PopoverProps['align']
  header?: ReactNode
  /** Etiqueta accesible del menú */
  label?: string
}

export function Dropdown({ trigger, items, align, header, label = 'Menú' }: DropdownProps) {
  return (
    <Popover
      trigger={trigger}
      align={align}
      className="min-w-52"
    >
      {(close) => (
        <div role="menu" aria-label={label} className="flex flex-col">
          {header && <div className="px-2 py-1.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">{header}</div>}
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                if (item.disabled) return
                close()
                item.onSelect()
              }}
              className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-40',
                item.danger
                  ? 'text-red-600 hover:bg-red-500/10 dark:text-red-400'
                  : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800',
              )}
            >
              {item.icon && <span className="shrink-0 text-neutral-500 dark:text-neutral-400">{item.icon}</span>}
              <span className="flex-1">{item.label}</span>
              {item.hint && <span className="text-xs text-neutral-400 dark:text-neutral-500">{item.hint}</span>}
              {item.checked && <Check size={14} className="shrink-0 text-neutral-500 dark:text-neutral-400" />}
            </button>
          ))}
        </div>
      )}
    </Popover>
  )
}
