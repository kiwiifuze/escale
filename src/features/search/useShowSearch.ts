import { useEffect, useState } from 'react'
import { userMessage } from '../../data/errors'
import { tvmaze } from '../../data/tvmaze/client'
import type { Show } from '../../domain/types'

export type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; results: Show[] }
  | { status: 'error'; message: string }

type SettledState = Extract<SearchState, { status: 'success' | 'error' }>

/** Délai avant d'interroger TVmaze, pour ne pas appeler l'API à chaque frappe. */
export const SEARCH_DEBOUNCE_MS = 300

export function useShowSearch(query: string) {
  const trimmed = query.trim()
  const [attempt, setAttempt] = useState(0)
  // Clé de la requête en cours : un résultat n'est affiché que s'il correspond à cette clé.
  const requestKey = `${attempt}:${trimmed}`
  const [settled, setSettled] = useState<{ key: string; state: SettledState } | null>(null)

  useEffect(() => {
    if (trimmed === '') return

    let stale = false
    const timer = setTimeout(() => {
      tvmaze.searchShows(trimmed).then(
        (results) => {
          if (!stale) setSettled({ key: requestKey, state: { status: 'success', results } })
        },
        (error: unknown) => {
          if (!stale) {
            setSettled({ key: requestKey, state: { status: 'error', message: userMessage(error) } })
          }
        },
      )
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [trimmed, requestKey])

  // L'état affiché est dérivé pendant le rendu plutôt que stocké.
  const state: SearchState =
    trimmed === ''
      ? { status: 'idle' }
      : settled?.key === requestKey
        ? settled.state
        : { status: 'loading' }

  return { state, retry: () => setAttempt((value) => value + 1) }
}
