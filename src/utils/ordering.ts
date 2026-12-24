import type { Card } from '../types/kanban'

/** Tarjetas ordenadas por su campo `order`. */
export function orderByCards(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => a.order - b.order)
}
