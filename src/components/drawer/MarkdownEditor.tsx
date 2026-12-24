import { lazy, Suspense, useState } from 'react'
import remarkGfm from 'remark-gfm'
import { Eye, Pencil } from 'lucide-react'
import { cn } from '../../utils/cn'

// El renderizador de Markdown solo se carga cuando se abre una tarjeta.
const ReactMarkdown = lazy(() => import('react-markdown'))

export interface MarkdownEditorProps {
  value: string
  onChange: (value: string) => void
  ariaLabel?: string
}

type Mode = 'split' | 'edit' | 'preview'

/** Pulsar el modo activo deja el editor en «solo editar». */
const MODES: Array<{ id: Exclude<Mode, 'edit'>; label: string; icon: typeof Eye }> = [
  { id: 'split', label: 'Editar y vista previa', icon: Pencil },
  { id: 'preview', label: 'Solo vista previa', icon: Eye },
]

/**
 * Editor de Markdown con vista previa en vivo.
 * `react-markdown` no interpreta HTML sin `rehype-raw`, así que el contenido es seguro por defecto.
 */
export function MarkdownEditor({ value, onChange, ariaLabel = 'Descripción' }: MarkdownEditorProps) {
  const [mode, setMode] = useState<Mode>('split')

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor="card-description" className="text-xs font-semibold tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          Descripción
        </label>
        <div role="group" aria-label="Modo del editor" className="flex gap-0.5">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mode === item.id}
              aria-label={item.label}
              title={item.label}
              onClick={() => setMode(mode === item.id ? 'edit' : item.id)}
              className={cn(
                'flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs transition-colors',
                mode === item.id
                  ? 'bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-100'
                  : 'text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800',
              )}
            >
              <item.icon size={13} />
            </button>
          ))}
        </div>
      </div>

      <div className={cn('grid gap-3', mode === 'split' && 'md:grid-cols-2')}>
        {mode !== 'preview' && (
          <textarea
            id="card-description"
            aria-label={ariaLabel}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Añade una descripción… Admite Markdown: **negrita**, listas, # títulos, `código` y tareas - [ ]."
            spellCheck
            className={cn(
              'min-h-48 w-full resize-y rounded-lg border border-neutral-300 bg-white p-3 font-mono text-sm leading-relaxed text-neutral-900',
              'placeholder:text-neutral-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30',
              'dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100 dark:placeholder:text-neutral-500',
            )}
          />
        )}
        {mode !== 'edit' && (
          <div
            aria-label="Vista previa de la descripción"
            className={cn(
              'markdown min-h-48 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-neutral-800',
              'dark:border-neutral-800 dark:bg-neutral-950/60 dark:text-neutral-200',
            )}
          >
            {value.trim() ? (
              <Suspense fallback={<p className="text-sm text-neutral-400 dark:text-neutral-500">Cargando vista previa…</p>}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{value}</ReactMarkdown>
              </Suspense>
            ) : (
              <p className="text-sm text-neutral-400 dark:text-neutral-500">
                La vista previa aparecerá aquí mientras escribes.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
