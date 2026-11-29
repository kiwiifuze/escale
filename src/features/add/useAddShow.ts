/**
 * Ajout d'une série à la bibliothèque, partagé par la Recherche et la page série.
 * La question « Où en es-tu ? » n'est posée que si des épisodes sont déjà sortis.
 */
import { useState } from 'react'
import { userMessage } from '../../data/errors'
import { library } from '../../data/library'
import { needsStartingPoint } from '../../domain/progress'
import type { Episode, Show, StartingPoint } from '../../domain/types'
import { useToast } from '../../ui/toast-context'

export type AddState =
  | { step: 'idle' }
  | { step: 'loading' }
  | { step: 'asking'; episodes: Episode[] }
  | { step: 'error'; message: string }

export function useAddShow(show: Pick<Show, 'id' | 'name'>) {
  const toast = useToast()
  const [state, setState] = useState<AddState>({ step: 'idle' })

  async function confirm(startingPoint: StartingPoint) {
    setState({ step: 'loading' })
    try {
      await library.addToLibrary(show.id, startingPoint)
      setState({ step: 'idle' })
      toast(`${show.name} ajoutée à ta bibliothèque.`)
    } catch (error) {
      setState({ step: 'error', message: userMessage(error) })
    }
  }

  async function start() {
    setState({ step: 'loading' })
    try {
      const { episodes } = await library.getShow(show.id)
      if (needsStartingPoint(episodes, new Date())) {
        setState({ step: 'asking', episodes })
      } else {
        await confirm({ kind: 'start' })
      }
    } catch (error) {
      setState({ step: 'error', message: userMessage(error) })
    }
  }

  return { state, start, confirm, cancel: () => setState({ step: 'idle' }) }
}
