import { describe, expect, it, beforeEach, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from './App'
import { resetStore } from './test/fixtures'
import { useKanbanStore } from './store/useKanbanStore'

const store = () => useKanbanStore.getState()
const card = (id: string) => store().boards[0].cards.find((c) => c.id === id)

/** Devuelve `false` si el atajo se atendió (se canceló el comportamiento por defecto). */
function keyDown(key: string, options: KeyboardEventInit = {}): boolean {
  return fireEvent.keyDown(window, { key, ...options })
}

describe('App · atajos de teclado', () => {
  beforeEach(() => resetStore())

  it('abre la paleta de comandos con Ctrl+K y la cierra con Esc', () => {
    render(<App />)
    expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument()

    keyDown('k', { ctrlKey: true })
    const palette = screen.getByRole('dialog', { name: 'Paleta de comandos' })
    expect(within(palette).getByRole('option', { name: /^Tablero de prueba/ })).toBeInTheDocument()
    expect(within(palette).getByRole('option', { name: /^Diseñar la portada/ })).toBeInTheDocument()

    keyDown('Escape')
    expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument()
  })

  it('ejecuta una acción de la paleta: cambiar a vista Lista', () => {
    render(<App />)
    keyDown('k', { metaKey: true })

    const input = screen.getByRole('textbox', { name: 'Buscar en la paleta de comandos' })
    fireEvent.change(input, { target: { value: 'vista lista' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(store().view).toBe('list')
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument()
  })

  it('abre una tarjeta desde la paleta', () => {
    render(<App />)
    keyDown('k', { ctrlKey: true })

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar en la paleta de comandos' }), { target: { value: 'documentar' } })
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Buscar en la paleta de comandos' }), { key: 'Enter' })

    expect(screen.getByRole('dialog', { name: 'Detalles de la tarjeta Documentar la API' })).toBeInTheDocument()
  })

  it('deshace con Ctrl+Z y rehace con Ctrl+Shift+Z', () => {
    render(<App />)
    act(() => store().addCard('board_1', { columnId: 'col_todo', title: 'Hecha con atajo' }))
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Hecha con atajo' })).toBeInTheDocument()

    keyDown('z', { ctrlKey: true })
    expect(store().boards[0].cards).toHaveLength(4)
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta Hecha con atajo' })).not.toBeInTheDocument()

    keyDown('z', { ctrlKey: true, shiftKey: true })
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Hecha con atajo' })).toBeInTheDocument()

    keyDown('z', { ctrlKey: true })
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta Hecha con atajo' })).not.toBeInTheDocument()

    keyDown('y', { ctrlKey: true })
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Hecha con atajo' })).toBeInTheDocument()
  })

  it('no deshace ni rehace con Ctrl+Z mientras se escribe en un input', () => {
    render(<App />)
    act(() => store().addCard('board_1', { columnId: 'col_todo', title: 'Otra' }))
    const search = screen.getByRole('searchbox', { name: 'Buscar tarjetas' })
    search.focus()

    // El evento no se cancela: el navegador sigue gestionando el deshacer del propio campo
    expect(fireEvent.keyDown(search, { key: 'z', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(search, { key: 'z', ctrlKey: true, shiftKey: true })).toBe(true)
    expect(fireEvent.keyDown(search, { key: 'y', ctrlKey: true })).toBe(true)

    expect(screen.getByRole('button', { name: 'Abrir tarjeta Otra' })).toBeInTheDocument()
    expect(store().past).toHaveLength(1)
    expect(store().future).toHaveLength(0)
  })

  it('no deshace ni rehace con Ctrl+Z ni Cmd+Z dentro de un textarea', () => {
    render(<App />)
    act(() => {
      store().addCard('board_1', { columnId: 'col_todo', title: 'Temporal' })
      store().openCard('card_design')
    })
    const description = screen.getByLabelText('Descripción')
    description.focus()

    expect(fireEvent.keyDown(description, { key: 'z', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(description, { key: 'z', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(description, { key: 'z', metaKey: true, shiftKey: true })).toBe(true)
    expect(fireEvent.keyDown(description, { key: 'y', ctrlKey: true })).toBe(true)

    expect(store().boards[0].cards.some((c) => c.title === 'Temporal')).toBe(true)
    expect(store().past).toHaveLength(1)
    expect(store().future).toHaveLength(0)
  })

  it('deshace y rehace con Cmd+Z / Cmd+Shift+Z (macOS)', () => {
    render(<App />)
    act(() => store().addCard('board_1', { columnId: 'col_todo', title: 'De macOS' }))
    expect(screen.getByRole('button', { name: 'Abrir tarjeta De macOS' })).toBeInTheDocument()

    keyDown('z', { metaKey: true })
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta De macOS' })).not.toBeInTheDocument()

    keyDown('z', { metaKey: true, shiftKey: true })
    expect(screen.getByRole('button', { name: 'Abrir tarjeta De macOS' })).toBeInTheDocument()
  })

  it('Esc cierra primero la paleta y después el panel de la tarjeta', () => {
    render(<App />)
    act(() => store().openCard('card_design'))
    expect(screen.getByRole('dialog', { name: 'Detalles de la tarjeta Diseñar la portada' })).toBeInTheDocument()

    keyDown('k', { ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Paleta de comandos' })).toBeInTheDocument()

    keyDown('Escape')
    expect(screen.queryByRole('dialog', { name: 'Paleta de comandos' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Detalles de la tarjeta Diseñar la portada' })).toBeInTheDocument()

    keyDown('Escape')
    expect(screen.queryByRole('dialog', { name: /Detalles de la tarjeta/ })).not.toBeInTheDocument()
  })

  it('cambia entre vista Tablero y Lista desde la barra superior', () => {
    render(<App />)
    expect(screen.getAllByRole('region')).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: 'Lista' }))
    expect(store().view).toBe('list')
    expect(screen.getByRole('table')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tablero' }))
    expect(store().view).toBe('board')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getAllByRole('region')).toHaveLength(3)
  })

  it('deshace y rehace desde los botones de la barra superior', () => {
    render(<App />)
    const redo = screen.getByRole('button', { name: 'Rehacer' })
    expect(redo).toBeDisabled()

    act(() => store().archiveCard('board_1', 'card_design'))
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(card('card_design')?.archived).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Rehacer' }))
    expect(card('card_design')?.archived).toBe(true)
  })

  it('cierra el modal abierto con Esc', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tablero' }))
    expect(screen.getByRole('dialog', { name: 'Nuevo tablero' })).toBeInTheDocument()

    keyDown('Escape')
    expect(screen.queryByRole('dialog', { name: 'Nuevo tablero' })).not.toBeInTheDocument()
  })
})

describe('App · atajo N (nueva tarjeta)', () => {
  beforeEach(() => resetStore())

  it('crea una tarjeta en la primera columna, enfoca el título y guarda lo escrito al cerrar', () => {
    render(<App />)

    const notCancelled = keyDown('n')
    expect(notCancelled).toBe(false) // el atajo se atendió y se canceló el comportamiento por defecto

    const created = store().boards[0].cards.find((c) => c.title === 'Nueva tarjeta')
    expect(created).toMatchObject({ columnId: 'col_todo', order: 2 })
    expect(store().activeCardId).toBe(created?.id)

    const drawer = screen.getByRole('dialog', { name: 'Detalles de la tarjeta Nueva tarjeta' })
    const title = within(drawer).getByRole('textbox', { name: 'Título de la tarjeta' }) as HTMLTextAreaElement
    expect(title).toHaveFocus()
    expect(title).toHaveValue('Nueva tarjeta')
    // El texto queda seleccionado para sobrescribirlo escribiendo directamente
    expect(title.selectionStart).toBe(0)
    expect(title.selectionEnd).toBe('Nueva tarjeta'.length)

    fireEvent.change(title, { target: { value: 'Preparar la presentación' } })
    keyDown('Escape')

    expect(screen.queryByRole('dialog', { name: /Detalles de la tarjeta/ })).not.toBeInTheDocument()
    expect(store().boards[0].cards.find((c) => c.id === created?.id)?.title).toBe('Preparar la presentación')
    // Dos pasos: crear la tarjeta y editar su título
    expect(store().past).toHaveLength(2)
    keyDown('z', { ctrlKey: true })
    expect(store().boards[0].cards.find((c) => c.id === created?.id)?.title).toBe('Nueva tarjeta')
    keyDown('z', { ctrlKey: true })
    expect(store().boards[0].cards.some((c) => c.id === created?.id)).toBe(false)
  })

  it('no se dispara al escribir una "n" en un input', () => {
    render(<App />)

    const search = screen.getByRole('searchbox', { name: 'Buscar tarjetas' })
    search.focus()
    expect(fireEvent.keyDown(search, { key: 'n' })).toBe(true)
    expect(fireEvent.keyDown(search, { key: 'N', shiftKey: true })).toBe(true)

    fireEvent.click(within(screen.getByRole('region', { name: 'Columna Pendientes' })).getByRole('button', { name: '+ Añadir tarjeta' }))
    const quickInput = screen.getByRole('textbox', { name: 'Título de la nueva tarjeta en Pendientes' })
    quickInput.focus()
    expect(fireEvent.keyDown(quickInput, { key: 'n' })).toBe(true)

    expect(store().boards[0].cards).toHaveLength(4)
    expect(store().activeCardId).toBeNull()
    expect(store().focusCardTitle).toBe(false)
  })

  it('no se dispara al escribir una "n" en un textarea ni en la paleta de comandos', () => {
    render(<App />)
    act(() => store().openCard('card_design'))

    const description = screen.getByLabelText('Descripción')
    description.focus()
    expect(fireEvent.keyDown(description, { key: 'n' })).toBe(true)
    expect(store().boards[0].cards).toHaveLength(4)

    keyDown('k', { ctrlKey: true })
    const paletteInput = screen.getByRole('textbox', { name: 'Buscar en la paleta de comandos' })
    expect(paletteInput).toHaveFocus()
    expect(fireEvent.keyDown(paletteInput, { key: 'n' })).toBe(true)
    fireEvent.change(paletteInput, { target: { value: 'nueva' } })
    expect(fireEvent.keyDown(paletteInput, { key: 'n' })).toBe(true)

    // Sigue abierta la paleta y no se ha creado ninguna tarjeta
    expect(screen.getByRole('dialog', { name: 'Paleta de comandos' })).toBeInTheDocument()
    expect(store().boards[0].cards).toHaveLength(4)
  })

  it('no se dispara con modificadores ni con un modal o el panel de tarjeta abiertos', () => {
    render(<App />)

    // Ctrl+N (nueva ventana del navegador), Alt+N y Mayús+N no son el atajo
    expect(keyDown('n', { ctrlKey: true })).toBe(true)
    expect(keyDown('n', { metaKey: true })).toBe(true)
    expect(keyDown('n', { altKey: true })).toBe(true)
    expect(keyDown('N', { shiftKey: true })).toBe(true)
    expect(store().boards[0].cards).toHaveLength(4)

    // Con un modal abierto (foco en un control que no es de texto) tampoco
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo tablero' }))
    const modal = screen.getByRole('dialog', { name: 'Nuevo tablero' })
    const radio = within(modal).getByRole('radio', { name: /Personal/ })
    radio.focus()
    expect(fireEvent.keyDown(radio, { key: 'n' })).toBe(true)
    expect(store().boards[0].cards).toHaveLength(4)
    keyDown('Escape')

    // Con el panel de una tarjeta abierto (sin foco en un campo) tampoco
    act(() => store().openCard('card_design'))
    expect(keyDown('n')).toBe(true)
    expect(store().boards[0].cards).toHaveLength(4)
    expect(store().activeCardId).toBe('card_design')
  })
})

describe('App · tema', () => {
  beforeEach(() => {
    resetStore()
    document.documentElement.classList.add('dark')
  })

  it('arranca en modo oscuro y alterna al claro de forma persistente', () => {
    render(<App />)
    expect(document.documentElement).toHaveClass('dark')

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a tema claro' }))

    expect(document.documentElement).not.toHaveClass('dark')
    expect(JSON.parse(window.localStorage.getItem('kanban-personal') ?? '{}').state.ui.theme).toBe('light')

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a tema oscuro' }))
    expect(document.documentElement).toHaveClass('dark')
  })
})

describe('CardDrawer', () => {
  beforeEach(() => resetStore())

  it('muestra la descripción Markdown renderizada y las subtareas con su progreso', async () => {
    render(<App />)
    act(() => store().openCard('card_design'))

    const drawer = screen.getByRole('dialog', { name: 'Detalles de la tarjeta Diseñar la portada' })
    // La vista previa de Markdown se carga de forma diferida
    expect(await within(drawer).findByRole('heading', { level: 2, name: 'Objetivo' })).toBeInTheDocument()
    expect(within(drawer).getByText('minimalista')).toHaveProperty('tagName', 'STRONG')
    expect(within(drawer).getByRole('progressbar', { name: 'Progreso de subtareas' })).toHaveAttribute('aria-valuenow', '50')

    fireEvent.click(within(drawer).getByRole('checkbox', { name: 'Subtarea Revisión' }))
    expect(card('card_design')?.subtasks[1].completed).toBe(true)

    const newSubtask = within(drawer).getByRole('textbox', { name: 'Título de la nueva subtarea' })
    fireEvent.change(newSubtask, { target: { value: 'Enviar a imprenta' } })
    fireEvent.submit(newSubtask.closest('form')!)
    expect(card('card_design')?.subtasks.map((s) => s.title)).toEqual(['Boceto', 'Revisión', 'Enviar a imprenta'])

    fireEvent.click(within(drawer).getByRole('button', { name: 'Eliminar subtarea Boceto' }))
    expect(card('card_design')?.subtasks).toHaveLength(2)
  })

  it('no interpreta HTML de la descripción (Markdown seguro)', async () => {
    // Un bloque <script> y una etiqueta <img> con controlador de error no deben llegar al DOM
    act(() =>
      store().updateCard('board_1', 'card_fix', {
        description: '<script>alert(1)</script>\n\n**texto seguro** <img src=x onerror=alert(1)> [enlace](javascript:alert(1))',
      }),
    )
    const { container } = render(<App />)
    act(() => store().openCard('card_fix'))

    const strong = await screen.findByText('texto seguro', undefined, { timeout: 3000 })
    expect(strong).toHaveProperty('tagName', 'STRONG')
    expect(container.querySelector('script, img')).toBeNull()
    // Los enlaces con protocolos peligrosos pierden su destino
    const link = screen.getByText('enlace')
    expect(link).toHaveProperty('tagName', 'A')
    expect(link.getAttribute('href') ?? '').not.toMatch(/javascript:/i)
  })

  it('guarda el título con una pausa de escritura y al cerrar el panel', () => {
    vi.useFakeTimers()
    try {
      render(<App />)
      act(() => store().openCard('card_fix'))
      const title = screen.getByRole('textbox', { name: 'Título de la tarjeta' })

      fireEvent.change(title, { target: { value: 'Corregir el login' } })
      expect(card('card_fix')?.title).toBe('Corregir el error de login')

      act(() => vi.advanceTimersByTime(600))
      expect(card('card_fix')?.title).toBe('Corregir el login')

      fireEvent.change(title, { target: { value: 'Corregir el login ya' } })
      keyDown('Escape')
      expect(screen.queryByRole('dialog', { name: /Detalles de la tarjeta/ })).not.toBeInTheDocument()
      expect(card('card_fix')?.title).toBe('Corregir el login ya')
      // Título y descripción generan un único paso cada uno en el historial
      expect(store().past).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('cambia la prioridad, la columna y programa la fecha límite', () => {
    render(<App />)
    act(() => store().openCard('card_design'))

    fireEvent.change(screen.getByRole('combobox', { name: 'Prioridad' }), { target: { value: 'high' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Mover a la columna' }), { target: { value: 'col_done' } })
    expect(card('card_design')).toMatchObject({ priority: 'high', columnId: 'col_done' })

    fireEvent.click(screen.getByRole('button', { name: /Programar/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Mañana' }))
    expect(card('card_design')?.dueDate).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Mañana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Programar para más tarde' }))
    expect(card('card_design')?.dueDate).toBeNull()
  })

  it('archiva, envía a la papelera y restaura desde el panel', () => {
    render(<App />)
    act(() => store().openCard('card_fix'))

    fireEvent.click(screen.getByRole('button', { name: 'Archivar' }))
    expect(card('card_fix')?.archived).toBe(true)
    expect(screen.getByText('Archivada')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desarchivar' }))
    expect(card('card_fix')?.archived).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enviar a la papelera' }))
    expect(card('card_fix')?.deletedAt).not.toBeNull()
    expect(screen.getByText('En la papelera')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Restaurar' }))
    expect(card('card_fix')).toMatchObject({ deletedAt: null, columnId: 'col_todo' })
  })

  it('duplica la tarjeta desde el menú de acciones', async () => {
    render(<App />)
    act(() => store().openCard('card_design'))

    fireEvent.click(screen.getByRole('button', { name: 'Más acciones' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicar' }))

    await waitFor(() => expect(store().boards[0].cards).toHaveLength(5))
    expect(screen.getByRole('dialog', { name: 'Detalles de la tarjeta Diseñar la portada (copia)' })).toBeInTheDocument()
  })

  it('cierra el panel si la tarjeta deja de existir', () => {
    render(<App />)
    act(() => store().openCard('card_fix'))
    expect(screen.getByRole('dialog', { name: 'Detalles de la tarjeta Corregir el error de login' })).toBeInTheDocument()

    act(() => store().deleteCardPermanently('board_1', 'card_fix'))
    expect(screen.queryByRole('dialog', { name: /Detalles de la tarjeta/ })).not.toBeInTheDocument()
  })

  it('muestra la descripción del ejemplo en Markdown con listas y tareas', async () => {
    render(<App />)
    act(() => store().openCard('card_design'))

    const drawer = screen.getByRole('dialog', { name: 'Detalles de la tarjeta Diseñar la portada' })
    expect(await within(drawer).findByRole('heading', { level: 2, name: 'Objetivo' })).toBeInTheDocument()
    expect(within(drawer).getByRole('checkbox', { name: /Boceto/ })).toBeChecked()
    expect(within(drawer).getByRole('checkbox', { name: /Revisión/ })).not.toBeChecked()
  })
})

describe('App · búsqueda y filtros', () => {
  beforeEach(() => resetStore())

  it('filtra por etiqueta y prioridad desde el panel y limpia los filtros', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }))
    const panel = screen.getByRole('dialog')
    fireEvent.click(within(panel).getByRole('button', { name: 'Frontend' }))

    expect(store().filters.tagIds).toEqual(['tag_frontend'])
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta Corregir el error de login' })).not.toBeInTheDocument()

    // Los filtros se combinan con Y: etiqueta Frontend y prioridad Urgente no coinciden con ninguna tarjeta
    fireEvent.click(within(panel).getByRole('button', { name: 'Urgente' }))
    expect(store().filters.priorities).toEqual(['urgent'])
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).not.toBeInTheDocument()
    expect(screen.getByText('No hay tarjetas que coincidan')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filtros, 2 activos' })).toBeInTheDocument()

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Limpiar' }))
    expect(store().filters).toEqual({ tagIds: [], priorities: [], due: 'all', subtasks: 'all' })
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Corregir el error de login' })).toBeInTheDocument()
  })

  it('busca en tiempo real y permite limpiar la búsqueda', () => {
    render(<App />)
    const search = screen.getByRole('searchbox', { name: 'Buscar tarjetas' })
    fireEvent.change(search, { target: { value: 'login' } })

    expect(store().search).toBe('login')
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Corregir el error de login' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(store().search).toBe('')
    expect(screen.getByRole('button', { name: 'Abrir tarjeta Diseñar la portada' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Buscar tarjetas' })).toHaveValue('')
  })
})

describe('App · barra lateral', () => {
  beforeEach(() => resetStore())

  it('el menú de opciones del tablero se apila por encima del contenido', () => {
    render(<App />)
    const optionsButton = screen.getByRole('button', { name: 'Opciones del tablero' })
    // `backdrop-blur` en la cabecera crea un contexto de apilamiento; sin z-30 <main> lo tapa
    expect(optionsButton.closest('header')).toHaveClass('relative', 'z-30')

    fireEvent.click(optionsButton)
    const menu = screen.getByRole('menu', { name: 'Opciones del tablero' })
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Editar descripción',
      'Gestionar etiquetas',
      'Eliminar tablero',
    ])
  })

  it('colapsa y expande la barra lateral manteniendo el acceso a la paleta', () => {
    render(<App />)

    fireEvent.click(screen.getAllByRole('button', { name: 'Ocultar barra lateral' })[0])
    expect(store().sidebarCollapsed).toBe(true)
    expect(screen.getByRole('button', { name: 'Abrir tablero Tablero de prueba' })).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: 'Mostrar barra lateral' })[0])
    expect(store().sidebarCollapsed).toBe(false)
    expect(screen.getByRole('complementary', { name: 'Barra lateral' })).toHaveTextContent('Exportar / Importar JSON')
  })
})
