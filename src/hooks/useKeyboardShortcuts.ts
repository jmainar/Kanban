import { useEffect } from 'react'
import { useKanbanStore } from '../store/useKanbanStore'
import { closeTopOverlay } from '../utils/overlayStack'

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

/**
 * Atajos globales:
 * - `Ctrl/Cmd + K`: command palette
 * - `N`: nueva tarjeta en el tablero activo (fuera de campos de texto y de overlays)
 * - `Ctrl/Cmd + Z`: deshacer · `Ctrl/Cmd + Shift + Z` o `Ctrl + Y`: rehacer
 * - `Esc`: cerrar el último elemento abierto (drawer, modal o palette)
 *
 * Mientras se escribe en un `input`, `textarea`, `select` o elemento editable, no se
 * interceptan teclas sueltas ni Deshacer/Rehacer: los gestiona el propio campo.
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useKanbanStore.getState()
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      if (mod && key === 'k') {
        event.preventDefault()
        state.setCommandOpen(!state.commandOpen)
        return
      }

      if (event.key === 'Escape') {
        if (closeTopOverlay()) event.preventDefault()
        return
      }

      // Dentro de un campo de texto, Deshacer/Rehacer y las teclas sueltas son del campo.
      if (isEditable(event.target)) return

      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) state.redo()
        else state.undo()
        return
      }

      if (event.ctrlKey && !event.metaKey && key === 'y') {
        event.preventDefault()
        state.redo()
        return
      }

      // `N`: nueva tarjeta. No debe robar combinaciones del navegador (Ctrl+N) ni
      // actuar con un modal, la paleta o el panel de una tarjeta abiertos.
      if (key === 'n' && !mod && !event.altKey && !event.shiftKey) {
        if (state.commandOpen || state.modal || state.activeCardId) return
        if (state.createQuickCard()) event.preventDefault()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
