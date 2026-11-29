/**
 * Arrêter une série qui ne plaît plus, ou la reprendre. Elle reste dans la bibliothèque avec sa
 * progression et son avis, mais ne remonte plus dans « À regarder », « À venir » ni le calendrier.
 */
import { useState } from 'react'
import { userMessage } from '../../data/errors'
import { library, type LibraryEntry } from '../../data/library'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { useToast } from '../../ui/toast-context'

function useSetStopped(entry: LibraryEntry, name: string) {
  const toast = useToast()
  const [pending, setPending] = useState(false)

  async function setStopped(stopped: boolean) {
    setPending(true)
    try {
      await library.setStopped(entry.showId, stopped)
      toast(stopped ? `${name} arrêtée.` : `${name} reprise.`)
    } catch (error) {
      toast(userMessage(error))
    } finally {
      setPending(false)
    }
  }

  return { pending, setStopped }
}

/** Bandeau d'une série arrêtée, avec le bouton pour la reprendre. */
export function StoppedNotice({ entry, name }: { entry: LibraryEntry; name: string }) {
  const { pending, setStopped } = useSetStopped(entry, name)
  if (entry.stoppedAt === null) return null

  const date = new Date(entry.stoppedAt).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <section
      aria-label="Série arrêtée"
      className="mb-4 flex flex-col gap-3 rounded-card bg-surface p-4 shadow-soft"
    >
      <div className="flex items-center gap-2">
        <Badge tone="muted">Arrêtée</Badge>
        <span className="text-caption text-ink-muted">le {date}</span>
      </div>
      <p className="text-small text-ink">
        Elle n'apparaît plus dans « À regarder » ni dans le calendrier. Ta progression et ton avis
        sont conservés.
      </p>
      <Button
        variant="secondary"
        className="self-start"
        disabled={pending}
        onClick={() => void setStopped(false)}
      >
        Reprendre la série
      </Button>
    </section>
  )
}

/** Bouton discret « Arrêter cette série » (seulement si elle est suivie). */
export function StopButton({ entry, name }: { entry: LibraryEntry; name: string }) {
  const { pending, setStopped } = useSetStopped(entry, name)
  if (entry.stoppedAt !== null) return null

  return (
    <Button
      variant="ghost"
      className="w-full"
      disabled={pending}
      onClick={() => void setStopped(true)}
    >
      Arrêter cette série
    </Button>
  )
}
