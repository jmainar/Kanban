import { useEffect, useRef } from 'react'

/**
 * Guarda un valor tras un tiempo sin cambios (p. ej. mientras el usuario escribe).
 * Así cada pausa de escritura genera un solo paso en el historial.
 * Al desmontar el componente se guardan los cambios pendientes.
 */
export function useDebouncedSave<T>(value: T, onSave: (value: T) => void, delay = 500): void {
  const onSaveRef = useRef(onSave)
  onSaveRef.current = onSave
  const committedRef = useRef(value)
  const latestRef = useRef(value)
  latestRef.current = value

  useEffect(() => {
    if (Object.is(value, committedRef.current)) return
    const timer = window.setTimeout(() => {
      committedRef.current = value
      onSaveRef.current(value)
    }, delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  useEffect(
    () => () => {
      if (!Object.is(latestRef.current, committedRef.current)) onSaveRef.current(latestRef.current)
    },
    [],
  )
}
