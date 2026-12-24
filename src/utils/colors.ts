import type { ColumnColor, Priority, TagColor } from '../types/kanban'
import { PRIORITY_LABELS } from './filters'

export interface PaletteEntry {
  /** Clase para puntos, barras e indicadores */
  dot: string
  /** Clase para chips y fondos suaves */
  soft: string
  /** Clase de muestra en el selector de color */
  swatch: string
  /** Clase para texto sobre fondos neutros */
  text: string
}

/** Clases completas para que Tailwind las detecte al analizar el código. */
const PALETTE: Record<TagColor, PaletteEntry> = {
  slate: {
    dot: 'bg-slate-400',
    soft: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    swatch: 'bg-slate-400',
    text: 'text-slate-500 dark:text-slate-400',
  },
  red: {
    dot: 'bg-red-500',
    soft: 'bg-red-500/10 text-red-700 dark:text-red-300',
    swatch: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
  },
  orange: {
    dot: 'bg-orange-500',
    soft: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
    swatch: 'bg-orange-500',
    text: 'text-orange-600 dark:text-orange-400',
  },
  amber: {
    dot: 'bg-amber-500',
    soft: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    swatch: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
  },
  green: {
    dot: 'bg-green-500',
    soft: 'bg-green-500/10 text-green-700 dark:text-green-300',
    swatch: 'bg-green-500',
    text: 'text-green-600 dark:text-green-400',
  },
  teal: {
    dot: 'bg-teal-500',
    soft: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
    swatch: 'bg-teal-500',
    text: 'text-teal-600 dark:text-teal-400',
  },
  blue: {
    dot: 'bg-blue-500',
    soft: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
    swatch: 'bg-blue-500',
    text: 'text-blue-600 dark:text-blue-400',
  },
  violet: {
    dot: 'bg-violet-500',
    soft: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
    swatch: 'bg-violet-500',
    text: 'text-violet-600 dark:text-violet-400',
  },
  pink: {
    dot: 'bg-pink-500',
    soft: 'bg-pink-500/10 text-pink-700 dark:text-pink-300',
    swatch: 'bg-pink-500',
    text: 'text-pink-600 dark:text-pink-400',
  },
}

export const COLOR_NAMES: Record<ColumnColor, string> = {
  none: 'Sin color',
  slate: 'Gris',
  red: 'Rojo',
  orange: 'Naranja',
  amber: 'Ámbar',
  green: 'Verde',
  teal: 'Turquesa',
  blue: 'Azul',
  violet: 'Violeta',
  pink: 'Rosa',
}

export function palette(color: TagColor): PaletteEntry {
  return PALETTE[color]
}

/** Clase de la barra superior de una columna según su color. */
export function columnAccent(color: ColumnColor): string {
  return color === 'none' ? 'bg-transparent' : PALETTE[color].dot
}

export const PRIORITY_STYLES: Record<Priority, { chip: string; icon: string; bar: string }> = {
  low: {
    chip: 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-400',
    icon: 'text-neutral-500 dark:text-neutral-400',
    bar: 'bg-neutral-400',
  },
  medium: {
    chip: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
    icon: 'text-blue-500',
    bar: 'bg-blue-500',
  },
  high: {
    chip: 'bg-orange-500/10 text-orange-700 dark:text-orange-300',
    icon: 'text-orange-500',
    bar: 'bg-orange-500',
  },
  urgent: {
    chip: 'bg-red-500/10 text-red-700 dark:text-red-300',
    icon: 'text-red-500',
    bar: 'bg-red-500',
  },
}

export const PRIORITY_OPTIONS = (Object.keys(PRIORITY_LABELS) as Priority[]).map((value) => ({
  value,
  label: PRIORITY_LABELS[value],
}))
