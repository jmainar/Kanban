import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

const FIELD =
  'w-full rounded-lg border border-neutral-300 bg-white text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-50'

interface FieldWrapperProps {
  label?: string
  hint?: ReactNode
  className?: string
  children: (id: string, describedBy: string | undefined) => ReactNode
}

function FieldWrapper({ label, hint, className, children }: FieldWrapperProps) {
  const id = useId()
  const hintId = `${id}-hint`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-neutral-600 dark:text-neutral-400">
          {label}
        </label>
      )}
      {children(id, hint ? hintId : undefined)}
      {hint && (
        <p id={hintId} className="text-xs text-neutral-500 dark:text-neutral-400">
          {hint}
        </p>
      )}
    </div>
  )
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label?: string
  hint?: ReactNode
  wrapperClassName?: string
  className?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, wrapperClassName, className, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} className={wrapperClassName}>
      {(id, describedBy) => (
        <input ref={ref} id={id} aria-describedby={describedBy} className={cn(FIELD, 'h-9 px-3', className)} {...rest} />
      )}
    </FieldWrapper>
  )
})

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  label?: string
  hint?: ReactNode
  wrapperClassName?: string
  className?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, wrapperClassName, className, ...rest },
  ref,
) {
  return (
    <FieldWrapper label={label} hint={hint} className={wrapperClassName}>
      {(id, describedBy) => (
        <textarea ref={ref} id={id} aria-describedby={describedBy} className={cn(FIELD, 'px-3 py-2', className)} {...rest} />
      )}
    </FieldWrapper>
  )
})

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  label?: string
  wrapperClassName?: string
  /** Oculta el borde para usarse dentro de una celda o un menú */
  bare?: boolean
  className?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, wrapperClassName, bare, className, children, ...rest },
  ref,
) {
  const field = (
    <select
      ref={ref}
      className={cn(FIELD, 'h-9 cursor-pointer pr-8', bare && 'h-7 border-transparent bg-transparent pr-6 text-xs dark:bg-transparent', className)}
      {...rest}
    >
      {children}
    </select>
  )
  if (!label) {
    return <span className={cn('relative inline-flex', wrapperClassName)}>{field}</span>
  }
  return (
    <FieldWrapper label={label} className={wrapperClassName}>
      {(id) => (
        <select id={id} className={cn(FIELD, 'h-9 cursor-pointer pr-8', className)} {...rest}>
          {children}
        </select>
      )}
    </FieldWrapper>
  )
})
