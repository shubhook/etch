import { useCallback, useEffect, useState } from 'react'

/**
 * `value` once it has stopped changing for `delay` ms. Each change restarts
 * the wait, so typing settles once when the typing pauses. `flush` takes the
 * current value right away (a Run button).
 */
export function useDebounced<T>(value: T, delay: number): [T, () => void] {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  const flush = useCallback(() => setSettled(value), [value])
  return [settled, flush]
}
