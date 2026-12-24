/**
 * Pila de elementos superpuestos abiertos (modales, drawer, command palette, popovers).
 * `Esc` cierra siempre el último que se abrió.
 */
type CloseHandler = () => void

const stack: { id: symbol; close: CloseHandler }[] = []

export function pushOverlay(id: symbol, close: CloseHandler): void {
  stack.push({ id, close })
}

export function removeOverlay(id: symbol): void {
  const index = stack.findIndex((entry) => entry.id === id)
  if (index !== -1) stack.splice(index, 1)
}

/** Cierra el elemento superior. Devuelve `false` si no hay ninguno abierto. */
export function closeTopOverlay(): boolean {
  const top = stack[stack.length - 1]
  if (!top) return false
  top.close()
  return true
}
