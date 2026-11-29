/** Ajouter la série (si non suivie) ou la retirer (avec confirmation, car la progression est perdue). */
import { useState } from 'react'
import { userMessage } from '../../data/errors'
import { library } from '../../data/library'
import type { Show } from '../../domain/types'
import { Button } from '../../ui/Button'
import { useToast } from '../../ui/toast-context'
import { StartingPointPicker } from '../add/StartingPointPicker'
import { useAddShow } from '../add/useAddShow'

export function FollowActions({ show, followed = false }: { show: Show; followed?: boolean }) {
  return followed ? <RemoveAction show={show} /> : <AddAction show={show} />
}

function AddAction({ show }: { show: Show }) {
  const { state, start, confirm, cancel } = useAddShow(show)

  return (
    <div className="mb-8 rounded-card bg-surface p-4 shadow-soft">
      {state.step === 'asking' ? (
        <StartingPointPicker episodes={state.episodes} onConfirm={confirm} onCancel={cancel} />
      ) : (
        <Button className="w-full" onClick={start} disabled={state.step === 'loading'}>
          Ajouter à ma bibliothèque
        </Button>
      )}
      {state.step === 'error' && (
        <p role="alert" className="mt-3 text-small text-brand">
          {state.message}
        </p>
      )}
    </div>
  )
}

function RemoveAction({ show }: { show: Show }) {
  const toast = useToast()
  const [confirming, setConfirming] = useState(false)

  async function remove() {
    try {
      await library.removeFromLibrary(show.id)
      toast(`${show.name} retirée de ta bibliothèque.`)
    } catch (error) {
      toast(userMessage(error))
      setConfirming(false)
    }
  }

  if (!confirming) {
    return (
      <Button variant="ghost" className="w-full" onClick={() => setConfirming(true)}>
        Retirer de ma bibliothèque
      </Button>
    )
  }

  return (
    <div role="group" aria-label="Confirmer le retrait" className="rounded-card bg-surface p-4">
      <p className="mb-3 text-small text-ink">
        Retirer {show.name} ? Ta progression sur cette série sera perdue.
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={() => setConfirming(false)}>
          Annuler
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => void remove()}>
          Retirer
        </Button>
      </div>
    </div>
  )
}
