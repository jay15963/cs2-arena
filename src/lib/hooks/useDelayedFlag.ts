import { useEffect, useState } from 'react'

/** Liga o flag só depois de `delayMs` (skeleton/progresso só para esperas perceptíveis, §5.17). */
export function useDelayedFlag(flag: boolean, delayMs = 300): boolean {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!flag) {
      setShown(false)
      return
    }
    const id = setTimeout(() => setShown(true), delayMs)
    return () => clearTimeout(id)
  }, [flag, delayMs])
  return flag && shown
}
