import { useEffect, useState } from 'react'
import { userMessage } from '../../data/errors'
import { library, type ShowSnapshot } from '../../data/library'

type Settled = { status: 'success'; snapshot: ShowSnapshot } | { status: 'error'; message: string }
export type ShowDetailsState = { status: 'loading' } | Settled

/** Charge une série (cache local, ou TVmaze si le cache est absent ou périmé). */
export function useShowDetails(showId: number) {
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${attempt}:${showId}`
  const [settled, setSettled] = useState<{ key: string; state: Settled } | null>(null)

  useEffect(() => {
    let stale = false
    library.getShow(showId).then(
      (snapshot) => {
        if (!stale) setSettled({ key: requestKey, state: { status: 'success', snapshot } })
      },
      (error: unknown) => {
        if (!stale) {
          setSettled({ key: requestKey, state: { status: 'error', message: userMessage(error) } })
        }
      },
    )
    return () => {
      stale = true
    }
  }, [showId, requestKey])

  const state: ShowDetailsState =
    settled?.key === requestKey ? settled.state : { status: 'loading' }

  return { state, retry: () => setAttempt((value) => value + 1) }
}
