import { useRef, useState, type DragEvent } from 'react'
import { AlertCircle, CheckCircle2, Download, FileUp, Upload } from 'lucide-react'
import type { Board } from '../../types/kanban'
import { selectActiveBoard, useKanbanStore } from '../../store/useKanbanStore'
import { buildExportPayload, downloadJSON, readFileAsText, serializeExport, slugify } from '../../utils/importExport'
import { parseImportJson, type ParseResult } from '../../utils/schemas'
import { cn } from '../../utils/cn'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

type Tab = 'export' | 'import'
type ImportMode = 'merge' | 'replace'

interface Parsed {
  fileName: string
  result: Extract<ParseResult, { ok: true }>
}

export function ImportExportModal() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const [tab, setTab] = useState<Tab>('export')

  return (
    <Modal
      onClose={closeModal}
      title="Exportar / Importar JSON"
      description="Guarda una copia de tus tableros o recupérala desde un archivo."
      width="lg"
    >
      <div role="tablist" aria-label="Exportar o importar" className="mb-4 inline-flex rounded-lg bg-neutral-200/60 p-0.5 dark:bg-neutral-800">
        {(['export', 'import'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            onClick={() => setTab(item)}
            className={cn(
              'h-7 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors',
              tab === item ? 'bg-white text-neutral-900 shadow-sm dark:bg-neutral-700 dark:text-white' : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200',
            )}
          >
            {item === 'export' ? 'Exportar' : 'Importar'}
          </button>
        ))}
      </div>
      {tab === 'export' ? <ExportPanel /> : <ImportPanel />}
    </Modal>
  )
}

function exportFileName(board: Board | undefined) {
  return `kanban-${board ? slugify(board.name) : 'tableros'}-${new Date().toISOString().slice(0, 10)}.json`
}

function ExportPanel() {
  const notify = useKanbanStore((state) => state.notify)
  const closeModal = useKanbanStore((state) => state.closeModal)
  const board = useKanbanStore(selectActiveBoard)
  const boards = useKanbanStore((state) => state.boards)

  const download = (kind: 'board' | 'backup') => {
    const selected = kind === 'board' ? (board ? [board] : []) : boards
    if (selected.length === 0) return
    const payload = buildExportPayload({ kind, boards: selected })
    downloadJSON(serializeExport(payload), exportFileName(kind === 'board' ? board : undefined))
    notify(kind === 'board' ? 'Tablero exportado' : 'Copia de seguridad exportada')
    closeModal()
  }

  const options = [
    {
      kind: 'board' as const,
      icon: Download,
      title: 'Tablero actual',
      hint: board ? `«${board.name}» con ${board.cards.length} tarjetas` : 'No hay ningún tablero abierto',
      disabled: !board,
    },
    {
      kind: 'backup' as const,
      icon: FileUp,
      title: 'Copia de todos los tableros',
      hint: `${boards.length} ${boards.length === 1 ? 'tablero' : 'tableros'} en un solo archivo`,
      disabled: boards.length === 0,
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((option) => (
        <button
          key={option.kind}
          type="button"
          disabled={option.disabled}
          onClick={() => download(option.kind)}
          className={cn(
            'flex cursor-pointer flex-col items-start gap-2 rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
            'border-neutral-200 hover:border-indigo-500 hover:bg-indigo-500/5 dark:border-neutral-700 dark:hover:bg-indigo-500/10',
          )}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
            <option.icon size={18} />
          </span>
          <span className="text-sm font-semibold text-neutral-900 dark:text-white">{option.title}</span>
          <span className="text-xs text-neutral-500 dark:text-neutral-400">{option.hint}</span>
          <span className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">Descargar JSON</span>
        </button>
      ))}
      <p className="text-xs text-neutral-500 sm:col-span-2 dark:text-neutral-400">
        El archivo incluye columnas, tarjetas, etiquetas, subtareas y descripciones. También se puede volver a importar aquí.
      </p>
    </div>
  )
}

function ImportPanel() {
  const closeModal = useKanbanStore((state) => state.closeModal)
  const replaceBoards = useKanbanStore((state) => state.replaceBoards)
  const mergeImportedBoards = useKanbanStore((state) => state.mergeImportedBoards)
  const notify = useKanbanStore((state) => state.notify)
  const [parsed, setParsed] = useState<Parsed | null>(null)
  const [errors, setErrors] = useState<string[] | null>(null)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    const result = parseImportJson(await readFileAsText(file))
    if (result.ok) {
      setParsed({ fileName: file.name, result })
      setErrors(null)
    } else {
      setParsed(null)
      setErrors(result.errors)
    }
  }

  const submit = () => {
    if (!parsed) return
    const count = parsed.result.boards.length
    if (mode === 'replace') replaceBoards(parsed.result.boards)
    else mergeImportedBoards(parsed.result.boards)
    notify(
      mode === 'replace'
        ? `Tableros reemplazados (${count})`
        : count === 1
          ? '1 tablero importado y fusionado con los existentes'
          : `${count} tableros importados y fusionados con los existentes`,
    )
    closeModal()
  }

  const onDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setDragOver(false)
    void handleFile(event.dataTransfer.files[0])
  }

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Archivo JSON"
        onChange={(event) => {
          void handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed p-8 text-center transition-colors',
          dragOver ? 'border-indigo-500 bg-indigo-500/5' : 'border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:border-neutral-600 dark:hover:bg-neutral-800/40',
        )}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
          <Upload size={18} />
        </span>
        <span className="text-sm font-medium text-neutral-800 dark:text-neutral-100">
          Elige un archivo JSON o arrástralo aquí
        </span>
        <span className="text-xs text-neutral-500 dark:text-neutral-400">Se valida antes de importar nada</span>
      </button>

      {parsed && (
        <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
          <div className="flex items-start gap-2">
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-green-500" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-neutral-900 dark:text-white">Archivo válido: {parsed.fileName}</p>
              <ul className="mt-1 list-disc pl-4 text-sm text-neutral-600 dark:text-neutral-300">
                {parsed.result.boards.map((board) => (
                  <li key={board.id} className="truncate">
                    {board.name} · {board.columns.length} {board.columns.length === 1 ? 'columna' : 'columnas'} · {board.cards.length}{' '}
                    {board.cards.length === 1 ? 'tarjeta' : 'tarjetas'}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">Cómo importar</legend>
            {(
              [
                { id: 'merge', label: 'Fusionar', hint: 'Añade los tableros a los que ya tienes. Si coincide algún identificador, se regeneran.' },
                { id: 'replace', label: 'Reemplazar', hint: 'Borra todos tus tableros actuales y deja solo los del archivo.' },
              ] as const
            ).map((option) => (
              <label
                key={option.id}
                className={cn(
                  'flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors',
                  mode === option.id ? 'border-indigo-500 bg-indigo-500/5' : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800/50',
                )}
              >
                <input
                  type="radio"
                  name="import-mode"
                  value={option.id}
                  checked={mode === option.id}
                  onChange={() => setMode(option.id)}
                  className="mt-0.5 accent-indigo-600"
                />
                <span>
                  <span className="block text-sm font-medium text-neutral-900 dark:text-white">{option.label}</span>
                  <span className="block text-xs text-neutral-500 dark:text-neutral-400">{option.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setParsed(null)}>
              Elegir otro archivo
            </Button>
            <Button variant="primary" onClick={submit}>
              Importar ({parsed.result.boards.length})
            </Button>
          </div>
        </div>
      )}

      {errors && (
        <div role="alert" className="flex flex-col gap-2 rounded-lg border border-red-300 bg-red-500/5 p-4 dark:border-red-500/40 dark:bg-red-500/10">
          <div className="flex items-center gap-2 text-sm font-medium text-red-700 dark:text-red-300">
            <AlertCircle size={18} /> El archivo no es válido
          </div>
          <ul className="list-disc pl-5 text-sm text-red-700 dark:text-red-300">
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
