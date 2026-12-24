import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../utils/cn'

export function Badge({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        className,
      )}
      {...rest}
    />
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-neutral-300 bg-neutral-100 px-1 font-sans text-[11px] font-medium text-neutral-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
      {children}
    </kbd>
  )
}

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon: ReactNode
  title: string
  hint: string
  action?: ReactNode
}) {
  return (
    <div className="flex h-full min-h-48 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 p-8 text-center dark:border-neutral-700">
      <div className="text-neutral-400 dark:text-neutral-500">{icon}</div>
      <p className="text-sm font-medium text-neutral-700 dark:text-neutral-200">{title}</p>
      <p className="max-w-sm text-sm text-neutral-500 dark:text-neutral-400">{hint}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}
