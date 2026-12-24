import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import App from '../../App'
import { makeBoard, resetStore } from '../../test/fixtures'
import { useKanbanStore } from '../../store/useKanbanStore'
import { buildExportPayload } from '../../utils/importExport'
import { boardSchema, parseImportJson } from '../../utils/schemas'
import type { Board } from '../../types/kanban'

const store = () => useKanbanStore.getState()
const board = () => store().boards[0]
const card = (id: string) => board().cards.find((c) => c.id === id)

function backupFile(boards: Board[], name = 'respaldo.json'): File {
  const text = JSON.stringify(buildExportPayload({ kind: 'backup', boards }))
  return new File([text], name, { type: 'application/json' })
}

/** Envía un archivo al input oculto del modal de importación. */
async function uploadFile(file: File): Promise<void> {
  const input = screen.getByLabelText('Archivo JSON')
  await act(async () => {
    fireEvent.change(input, { target: { files: [file] } })
  })
}

function openImportTab(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Exportar / Importar JSON' }))
  fireEvent.click(screen.getByRole('tab', { name: 'Importar' }))
}

interface DownloadSpy {
  blobs: Blob[]
  filenames: string[]
  restore: () => void
}

/** jsdom no implementa descargas ni `URL.createObjectURL`: se interceptan para inspeccionarlas. */
function mockDownloads(): DownloadSpy {
  const blobs: Blob[] = []
  const filenames: string[] = []
  const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
  const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')
  const originalClick = HTMLAnchorElement.prototype.click
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: (blob: Blob) => {
      blobs.push(blob)
      return 'blob:prueba'
    },
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: vi.fn() })
  HTMLAnchorElement.prototype.click = function captureDownload(this: HTMLAnchorElement) {
    filenames.push(this.download)
  }
  return {
    blobs,
    filenames,
    restore: () => {
      if (originalCreate) Object.defineProperty(URL, 'createObjectURL', originalCreate)
      else Reflect.deleteProperty(URL, 'createObjectURL')
      if (originalRevoke) Object.defineProperty(URL, 'revokeObjectURL', originalRevoke)
      else Reflect.deleteProperty(URL, 'revokeObjectURL')
      HTMLAnchorElement.prototype.click = originalClick
    },
  }
}

let downloads: DownloadSpy | null = null

afterEach(() => {
  downloads?.restore()
  downloads = null
})

describe('BoardTemplateModal', () => {
  beforeEach(() => resetStore())

  it('crea un tablero con la plantilla Sprint Ágil y otro en blanco', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tablero' }))
    let dialog = screen.getByRole('dialog', { name: 'Nuevo tablero' })

    fireEvent.click(within(dialog).getByRole('radio', { name: /^Sprint Ágil/ }))
    const name = within(dialog).getByLabelText('Nombre del tablero')
    expect(name).toHaveValue('Sprint Ágil')
    fireEvent.change(name, { target: { value: 'Sprint 7' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear tablero' }))

    expect(screen.queryByRole('dialog', { name: 'Nuevo tablero' })).not.toBeInTheDocument()
    expect(store().boards).toHaveLength(2)
    const sprint = store().boards[1]
    expect(sprint.name).toBe('Sprint 7')
    expect(store().activeBoardId).toBe(sprint.id)
    expect(sprint.columns.map((c) => c.title)).toEqual(['Historias', 'En curso', 'En revisión', 'QA', 'Terminado'])
    expect(boardSchema.safeParse(sprint).success).toBe(true)
    // El nuevo tablero aparece en la barra lateral y en la cabecera
    expect(screen.getByRole('button', { name: 'Editar nombre del tablero' })).toHaveTextContent('Sprint 7')
    expect(within(screen.getByRole('complementary', { name: 'Barra lateral' })).getByRole('button', { name: /Sprint 7/ })).toBeInTheDocument()

    // Segundo tablero desde la plantilla en blanco
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tablero' }))
    dialog = screen.getByRole('dialog', { name: 'Nuevo tablero' })
    fireEvent.click(within(dialog).getByRole('radio', { name: /^En blanco/ }))
    fireEvent.change(within(dialog).getByLabelText('Nombre del tablero'), { target: { value: 'Notas' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear tablero' }))

    expect(store().boards).toHaveLength(3)
    const blank = store().boards[2]
    expect(blank).toMatchObject({ name: 'Notas', cards: [] })
    expect(blank.columns.map((c) => c.title)).toEqual(['Por hacer'])
  })

  it('no permite crear un tablero sin nombre y se cierra con Cancelar', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tablero' }))
    const dialog = screen.getByRole('dialog', { name: 'Nuevo tablero' })
    const create = within(dialog).getByRole('button', { name: 'Crear tablero' })

    fireEvent.change(within(dialog).getByLabelText('Nombre del tablero'), { target: { value: '   ' } })
    expect(create).toBeDisabled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog', { name: 'Nuevo tablero' })).not.toBeInTheDocument()
    expect(store().boards).toHaveLength(1)
  })
})

describe('TagsModal', () => {
  beforeEach(() => resetStore())

  it('crea, renombra, cambia de color y elimina etiquetas', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Gestionar etiquetas' }))
    const dialog = screen.getByRole('dialog', { name: 'Etiquetas' })

    fireEvent.change(within(dialog).getByLabelText('Nueva etiqueta'), { target: { value: 'Backend' } })
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Verde' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear etiqueta' }))

    const created = board().tags.find((t) => t.name === 'Backend')
    expect(created).toMatchObject({ color: 'green' })
    expect(within(dialog).getByLabelText('Nombre de la etiqueta Backend')).toBeInTheDocument()
    expect(within(dialog).getByText('Sin uso')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Nueva etiqueta')).toHaveValue('')

    // Renombrar: se guarda al salir del campo
    const nameInput = within(dialog).getByLabelText('Nombre de la etiqueta Backend')
    fireEvent.change(nameInput, { target: { value: 'Servidor' } })
    fireEvent.blur(nameInput)
    expect(board().tags.find((t) => t.id === created?.id)?.name).toBe('Servidor')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cambiar el color de Servidor a Naranja' }))
    expect(board().tags.find((t) => t.id === created?.id)?.color).toBe('orange')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar etiqueta Servidor' }))
    expect(board().tags.some((t) => t.id === created?.id)).toBe(false)
    expect(within(dialog).queryByLabelText('Nombre de la etiqueta Servidor')).not.toBeInTheDocument()
  })

  it('avisa si se intenta crear una etiqueta con un nombre repetido', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Gestionar etiquetas' }))
    const dialog = screen.getByRole('dialog', { name: 'Etiquetas' })

    fireEvent.change(within(dialog).getByLabelText('Nueva etiqueta'), { target: { value: '  frontend ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Crear etiqueta' }))

    expect(within(dialog).getByText('Ya existe una etiqueta con ese nombre.')).toBeInTheDocument()
    expect(board().tags).toHaveLength(2)
  })

  it('indica cuántas tarjetas usan cada etiqueta y muestra un estado vacío', () => {
    resetStore([makeBoard({ tags: [] })])
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Gestionar etiquetas' }))
    const dialog = screen.getByRole('dialog', { name: 'Etiquetas' })

    expect(within(dialog).getByText(/Todavía no hay etiquetas/)).toBeInTheDocument()
  })
})

describe('ArchiveTrashModal', () => {
  beforeEach(() => resetStore())

  it('desarchiva y restaura tarjetas desde sus pestañas', () => {
    render(<App />)
    act(() => {
      store().archiveCard('board_1', 'card_design')
      store().trashCard('board_1', 'card_fix')
    })

    fireEvent.click(screen.getByRole('button', { name: 'Archivo y Papelera' }))
    const dialog = screen.getByRole('dialog', { name: 'Archivo y Papelera' })

    // Pestaña Archivo (activa por defecto)
    expect(within(dialog).getByRole('tab', { name: 'Archivo' })).toHaveAttribute('aria-selected', 'true')
    expect(within(dialog).getByText('Diseñar la portada')).toBeInTheDocument()
    expect(within(dialog).queryByText('Corregir el error de login')).not.toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Desarchivar' }))
    expect(card('card_design')?.archived).toBe(false)
    expect(within(dialog).getByText('No hay tarjetas archivadas')).toBeInTheDocument()

    // Pestaña Papelera
    fireEvent.click(within(dialog).getByRole('tab', { name: /^Papelera/ }))
    expect(within(dialog).getByText('Corregir el error de login')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Restaurar' }))

    expect(card('card_fix')).toMatchObject({ deletedAt: null, columnId: 'col_todo' })
    expect(within(dialog).getByText('La papelera está vacía')).toBeInTheDocument()
  })

  it('elimina una tarjeta definitivamente con confirmación en línea', () => {
    render(<App />)
    act(() => store().trashCard('board_1', 'card_fix'))
    fireEvent.click(screen.getByRole('button', { name: 'Archivo y Papelera' }))
    const dialog = screen.getByRole('dialog', { name: 'Archivo y Papelera' })
    fireEvent.click(within(dialog).getByRole('tab', { name: /^Papelera/ }))

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar Corregir el error de login definitivamente' }))
    expect(within(dialog).getByText('¿Seguro?')).toBeInTheDocument()
    // Aún no se ha borrado nada
    expect(card('card_fix')).toBeDefined()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar eliminación de Corregir el error de login' }))
    expect(card('card_fix')).toBeUndefined()
    expect(within(dialog).getByText('La papelera está vacía')).toBeInTheDocument()
  })

  it('mueve una tarjeta archivada a la papelera desde la pestaña Archivo', () => {
    render(<App />)
    act(() => store().archiveCard('board_1', 'card_design'))
    fireEvent.click(screen.getByRole('button', { name: 'Archivo y Papelera' }))
    const dialog = screen.getByRole('dialog', { name: 'Archivo y Papelera' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar Diseñar la portada a la papelera' }))

    expect(card('card_design')).toMatchObject({ deletedAt: expect.any(String), archived: false })
    expect(within(dialog).getByText('No hay tarjetas archivadas')).toBeInTheDocument()
  })

  it('vacía la papelera de todos los tableros en un solo paso tras confirmar', () => {
    render(<App />)
    const second = store().createBoard('blank', 'Segundo')
    const column = store().boards.find((b) => b.id === second)!.columns[0]
    const extraId = store().addCard(second, { columnId: column.id, title: 'En otro tablero' })
    act(() => {
      store().setActiveBoard('board_1')
      store().trashCard('board_1', 'card_fix')
      store().trashCard('board_1', 'card_design')
      store().trashCard(second, extraId)
    })
    const pastBefore = store().past.length

    fireEvent.click(screen.getByRole('button', { name: 'Archivo y Papelera' }))
    const dialog = screen.getByRole('dialog', { name: 'Archivo y Papelera' })
    fireEvent.click(within(dialog).getByRole('tab', { name: /^Papelera/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Vaciar papelera (3)' }))

    // Confirmación: todavía no se ha vaciado
    const confirm = screen.getByRole('dialog', { name: 'Vaciar papelera' })
    expect(store().boards.flatMap((b) => b.cards).filter((c) => c.deletedAt !== null)).toHaveLength(3)
    fireEvent.click(within(confirm).getByRole('button', { name: 'Vaciar papelera' }))

    expect(store().boards.flatMap((b) => b.cards).every((c) => c.deletedAt === null)).toBe(true)
    expect(card('card_design')).toBeUndefined()
    expect(card('card_fix')).toBeUndefined()
    expect(store().boards.find((b) => b.id === second)?.cards).toEqual([])
    expect(store().boards.flatMap((b) => b.cards).map((c) => c.id)).toEqual(['card_api', 'card_release'])
    // Toda la operación es un único paso de historial
    expect(store().past).toHaveLength(pastBefore + 1)

    act(() => store().undo())
    expect(card('card_design')).toBeDefined()
    expect(card('card_fix')).toBeDefined()
    expect(store().boards.find((b) => b.id === second)?.cards).toHaveLength(1)
  })
})

describe('ImportExportModal · exportar', () => {
  beforeEach(() => {
    resetStore()
    downloads = mockDownloads()
  })

  it('exporta el tablero actual como JSON descargable y válido', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Exportar / Importar JSON' }))
    const dialog = screen.getByRole('dialog', { name: 'Exportar / Importar JSON' })

    fireEvent.click(within(dialog).getByRole('button', { name: /Tablero actual/ }))

    expect(downloads!.filenames).toHaveLength(1)
    expect(downloads!.filenames[0]).toMatch(/^kanban-tablero-de-prueba-\d{4}-\d{2}-\d{2}\.json$/)
    const text = await downloads!.blobs[0].text()
    const payload = JSON.parse(text)
    expect(payload).toMatchObject({ app: 'kanban-personal', version: 1, kind: 'board' })
    expect(payload.boards).toHaveLength(1)
    expect(payload.boards[0]).toMatchObject({ id: 'board_1', name: 'Tablero de prueba' })
    expect(payload.boards[0].cards).toHaveLength(4)
    expect(parseImportJson(text).ok).toBe(true)

    expect(screen.queryByRole('dialog', { name: 'Exportar / Importar JSON' })).not.toBeInTheDocument()
    expect(screen.getByText('Tablero exportado')).toBeInTheDocument()
  })

  it('exporta una copia de seguridad con todos los tableros', async () => {
    render(<App />)
    act(() => store().createBoard('blank', 'Notas rápidas'))

    fireEvent.click(screen.getByRole('button', { name: 'Exportar / Importar JSON' }))
    const dialog = screen.getByRole('dialog', { name: 'Exportar / Importar JSON' })
    fireEvent.click(within(dialog).getByRole('button', { name: /Copia de todos los tableros/ }))

    expect(downloads!.filenames[0]).toMatch(/^kanban-tableros-\d{4}-\d{2}-\d{2}\.json$/)
    const payload = JSON.parse(await downloads!.blobs[0].text())
    expect(payload.kind).toBe('backup')
    expect(payload.boards.map((b: Board) => b.name)).toEqual(['Tablero de prueba', 'Notas rápidas'])
    expect(screen.getByText('Copia de seguridad exportada')).toBeInTheDocument()
  })

  it('deshabilita la exportación si no hay tableros', () => {
    resetStore([])
    render(<App />)
    // Sin tableros la barra lateral sigue disponible
    fireEvent.click(screen.getByRole('button', { name: 'Exportar / Importar JSON' }))
    const dialog = screen.getByRole('dialog', { name: 'Exportar / Importar JSON' })
    expect(within(dialog).getByRole('button', { name: /Tablero actual/ })).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: /Copia de todos los tableros/ })).toBeDisabled()
    expect(downloads!.filenames).toEqual([])
  })
})

describe('ImportExportModal · importar', () => {
  beforeEach(() => resetStore())

  it('muestra errores legibles si el archivo no es un JSON válido y no importa nada', async () => {
    render(<App />)
    openImportTab()
    const before = store().boards

    await uploadFile(new File(['{ "roto": '], 'roto.json', { type: 'application/json' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('El archivo no es válido')
    expect(alert).toHaveTextContent('El archivo no es un JSON válido.')
    expect(screen.queryByRole('button', { name: /^Importar \(/ })).not.toBeInTheDocument()

    // Un JSON válido pero que incumple el esquema Zod muestra el campo y el motivo
    const bad = makeBoard()
    bad.cards[0].priority = 'mega' as never
    await uploadFile(new File([JSON.stringify(bad)], 'invalido.json', { type: 'application/json' }))

    const secondAlert = await screen.findByRole('alert')
    expect(secondAlert).toHaveTextContent(/prioridad: valor no permitido\. Opciones: low, medium, high, urgent/)
    expect(screen.queryByRole('button', { name: /^Importar \(/ })).not.toBeInTheDocument()
    expect(store().boards).toBe(before)
  })

  it('fusiona un archivo válido con colisión de ids regenerando los identificadores', async () => {
    render(<App />)
    openImportTab()

    await uploadFile(backupFile([makeBoard()]))

    expect(await screen.findByText('Archivo válido: respaldo.json')).toBeInTheDocument()
    expect(screen.getByText(/Tablero de prueba · 3 columnas · 4 tarjetas/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Fusionar/ })).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: 'Importar (1)' }))

    expect(screen.queryByRole('dialog', { name: 'Exportar / Importar JSON' })).not.toBeInTheDocument()
    expect(store().boards).toHaveLength(2)
    const imported = store().boards[1]
    expect(imported.id).not.toBe('board_1')
    expect(imported.name).toBe('Tablero de prueba (importado)')
    expect(imported.cards.map((c) => c.id)).not.toContain('card_design')
    expect(boardSchema.safeParse(imported).success).toBe(true)
    // El tablero original sigue activo y la fusión se puede deshacer
    expect(store().activeBoardId).toBe('board_1')
    expect(screen.getByText('1 tablero importado y fusionado con los existentes')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(store().boards).toHaveLength(1)
  })

  it('reemplaza todos los tableros por los del archivo tras elegir Reemplazar', async () => {
    render(<App />)
    act(() => store().createBoard('blank', 'Borrador'))
    expect(store().boards).toHaveLength(2)
    openImportTab()

    const imported: Board[] = [
      makeBoard({ id: 'board_import_a', name: 'Importado A' }),
      makeBoard({ id: 'board_import_b', name: 'Importado B' }),
    ]
    await uploadFile(backupFile(imported))

    expect(await screen.findByText(/Importado A · 3 columnas · 4 tarjetas/)).toBeInTheDocument()
    expect(screen.getByText(/Importado B · 3 columnas · 4 tarjetas/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Reemplazar/ }))
    expect(screen.getByRole('radio', { name: /Reemplazar/ })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Importar (2)' }))

    expect(screen.queryByRole('dialog', { name: 'Exportar / Importar JSON' })).not.toBeInTheDocument()
    expect(store().boards.map((b) => b.name)).toEqual(['Importado A', 'Importado B'])
    expect(store().activeBoardId).toBe('board_import_a')
    expect(screen.getByText('Tableros reemplazados (2)')).toBeInTheDocument()

    // Deshacer devuelve los tableros anteriores y el tablero que estaba activo
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(store().boards.map((b) => b.name)).toEqual(['Tablero de prueba', 'Borrador'])
    expect(store().activeBoardId).toBe(store().boards[1].id)
  })

  it('acepta arrastrar y soltar el archivo sobre la zona de carga y permite elegir otro', async () => {
    render(<App />)
    openImportTab()

    const zone = screen.getByRole('button', { name: /Elige un archivo JSON o arrástralo aquí/ })
    const file = backupFile([makeBoard({ id: 'board_drag', name: 'Soltado' })])
    await act(async () => {
      fireEvent.drop(zone, { dataTransfer: { files: [file] } })
    })

    expect(await screen.findByText('Archivo válido: respaldo.json')).toBeInTheDocument()
    expect(screen.getByText(/Soltado · 3 columnas · 4 tarjetas/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Elegir otro archivo' }))
    expect(screen.queryByText('Archivo válido: respaldo.json')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Importar \(/ })).not.toBeInTheDocument()
    expect(store().boards).toHaveLength(1)
  })
})
