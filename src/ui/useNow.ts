import { useEffect, useState } from 'react'

/**
 * Date courante, rafraîchie régulièrement : les statuts (« À venir » → « À regarder »)
 * et les libellés (« Demain » → « Aujourd'hui ») restent justes si l'écran reste ouvert.
 */
export function useNow(refreshMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), refreshMs)
    return () => clearInterval(timer)
  }, [refreshMs])

  return now
}
