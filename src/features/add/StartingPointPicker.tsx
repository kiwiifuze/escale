/**
 * Question « Où en es-tu ? » posée à l'ajout d'une série déjà commencée
 * (spécification produit, §5 — Option C). Affichée dans la carte, sans modale.
 */
import { useId, useMemo, useState } from 'react'
import { episodeCode, isAired, sortEpisodes } from '../../domain/progress'
import type { Episode, StartingPoint } from '../../domain/types'
import { Button } from '../../ui/Button'

interface Props {
  episodes: readonly Episode[]
  onConfirm: (startingPoint: StartingPoint) => void
  onCancel: () => void
}

export function StartingPointPicker({ episodes, onConfirm, onCancel }: Props) {
  const [choosing, setChoosing] = useState(false)
  const titleId = useId()

  return (
    <section aria-labelledby={titleId} className="mt-3 border-t border-border pt-3">
      <h3 id={titleId} className="mb-3 text-h3 text-ink">
        Où en es-tu ?
      </h3>

      {choosing ? (
        <EpisodeChooser
          episodes={episodes}
          onConfirm={(episodeId) => onConfirm({ kind: 'at-episode', episodeId })}
          onBack={() => setChoosing(false)}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <Button variant="secondary" onClick={() => onConfirm({ kind: 'start' })}>
            Je commence
          </Button>
          <Button variant="secondary" onClick={() => onConfirm({ kind: 'up-to-date' })}>
            Je suis à jour
          </Button>
          <Button variant="secondary" onClick={() => setChoosing(true)}>
            Choisir l'épisode
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            Annuler
          </Button>
        </div>
      )}
    </section>
  )
}

/** Choix du prochain épisode à regarder, parmi les épisodes déjà sortis. */
function EpisodeChooser({
  episodes,
  onConfirm,
  onBack,
}: {
  episodes: readonly Episode[]
  onConfirm: (episodeId: number) => void
  onBack: () => void
}) {
  const aired = useMemo(
    () => sortEpisodes(episodes).filter((episode) => isAired(episode, new Date())),
    [episodes],
  )
  const seasons = useMemo(() => [...new Set(aired.map((episode) => episode.season))], [aired])

  const [season, setSeason] = useState(seasons[0] ?? 1)
  const seasonEpisodes = aired.filter((episode) => episode.season === season)
  const [episodeId, setEpisodeId] = useState(seasonEpisodes[0]?.id)

  function changeSeason(next: number) {
    setSeason(next)
    setEpisodeId(aired.find((episode) => episode.season === next)?.id)
  }

  const selectClass =
    'h-11 w-full rounded-input border border-border bg-surface-raised px-3 text-body text-ink'

  return (
    <div className="flex flex-col gap-3">
      <p className="text-small text-ink-muted">Le prochain épisode que tu vas regarder :</p>

      <div className="flex gap-2">
        <label className="flex-1">
          <span className="mb-1 block text-caption text-ink-muted">Saison</span>
          <select
            value={season}
            onChange={(event) => changeSeason(Number(event.target.value))}
            className={selectClass}
          >
            {seasons.map((value) => (
              <option key={value} value={value}>
                Saison {value}
              </option>
            ))}
          </select>
        </label>

        <label className="flex-[2]">
          <span className="mb-1 block text-caption text-ink-muted">Épisode</span>
          <select
            value={episodeId}
            onChange={(event) => setEpisodeId(Number(event.target.value))}
            className={selectClass}
          >
            {seasonEpisodes.map((episode) => (
              <option key={episode.id} value={episode.id}>
                {episodeCode(episode)} — {episode.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex gap-2">
        <Button variant="ghost" onClick={onBack}>
          Retour
        </Button>
        <Button
          className="flex-1"
          disabled={episodeId === undefined}
          onClick={() => episodeId !== undefined && onConfirm(episodeId)}
        >
          Valider
        </Button>
      </div>
    </div>
  )
}
