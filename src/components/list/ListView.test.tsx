import { describe, expect, it, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { ListView } from './ListView'
import { makeBoard, resetStore } from '../../test/fixtures'
import { useKanbanStore } from '../../store/useKanbanStore'

const store = () => useKanbanStore.getState()
const card = (id: string) => store().boards[0].cards.find((c) => c.id === id)

/** Títulos de las filas de datos, en el orden en que se muestran. */
function rowTitles(): string[] {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).queryAllByRole('cell')[0].textContent ?? '')
}

describe('ListView', () => {
  beforeEach(() => resetStore())

  it('lista las tarjetas activas con columna, prioridad, etiquetas, fecha y subtareas', () => {
    // Una tarjeta archivada y otra en la papelera no deben aparecer
    store().archiveCard('board_1', 'card_release')
    store().trashCard('board_1', 'card_fix')
    render(<ListView />)

    const rows = screen.getAllByRole('row')
    expect(rows).toHaveLength(3)

    const design = within(rows[1])
    expect(design.getByText('Diseñar la portada')).toBeInTheDocument()
    expect(design.getByLabelText('Columna de Diseñar la portada')).toHaveValue('col_todo')
    expect(design.getByLabelText('Prioridad de Diseñar la portada')).toHaveValue('medium')
    expect(design.getByText('Frontend')).toBeInTheDocument()
    expect(design.getByRole('progressbar', { name: 'Progreso de subtareas' })).toHaveAttribute('aria-valuenow', '50')
    expect(design.getByText('1/2')).toBeInTheDocument()

    const api = within(rows[2])
    // La fecha límite del fixture (15/01/2026) ya ha pasado: se marca como vencida
    expect(api.getByText('Vencida')).toBeInTheDocument()
  })

  it('ordena por cualquier columna y alterna ascendente / descendente', () => {
    render(<ListView />)

    expect(rowTitles()).toEqual(['Diseñar la portada', 'Corregir el error de login', 'Documentar la API', 'Publicar la versión 1.0'])

    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por Título' }))
    expect(rowTitles()[0]).toBe('Corregir el error de login')
    expect(screen.getByRole('columnheader', { name: /Título/ })).toHaveAttribute('aria-sort', 'ascending')

    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por Título' }))
    expect(rowTitles()[0]).toBe('Publicar la versión 1.0')

    fireEvent.click(screen.getByRole('button', { name: 'Ordenar por Prioridad' }))
    expect(rowTitles()[0]).toBe('Documentar la API')
  })

  it('edita rápidamente la prioridad y la columna sin abrir la tarjeta', () => {
    render(<ListView />)

    fireEvent.change(screen.getByLabelText('Prioridad de Diseñar la portada'), { target: { value: 'urgent' } })
    expect(card('card_design')?.priority).toBe('urgent')

    fireEvent.change(screen.getByLabelText('Columna de Diseñar la portada'), { target: { value: 'col_done' } })
    expect(card('card_design')).toMatchObject({ columnId: 'col_done', order: 1 })

    expect(store().activeCardId).toBeNull()
  })

  it('aplica búsqueda y filtros, y permite limpiarlos', () => {
    act(() => store().setSearch('login'))
    render(<ListView />)

    expect(rowTitles()).toEqual(['Corregir el error de login'])

    act(() => store().setSearch('no-existe'))
    expect(screen.getByText('No hay tarjetas que coincidan')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda y filtros' }))
    expect(rowTitles()).toHaveLength(4)
  })

  it('muestra un estado vacío en un tablero sin tarjetas', () => {
    resetStore([makeBoard({ cards: [] })])
    render(<ListView />)

    expect(screen.getByText('Este tablero todavía no tiene tarjetas')).toBeInTheDocument()
  })

  it('abre la tarjeta al hacer clic en la fila o pulsar Enter', () => {
    render(<ListView />)

    fireEvent.click(screen.getByRole('row', { name: 'Abrir tarjeta Documentar la API' }))
    expect(store().activeCardId).toBe('card_api')

    store().closeCard()
    fireEvent.keyDown(screen.getByRole('row', { name: 'Abrir tarjeta Publicar la versión 1.0' }), { key: 'Enter' })
    expect(store().activeCardId).toBe('card_release')
  })
})
