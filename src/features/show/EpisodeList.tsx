/**
 * Saisons et épisodes (UX §6-7) : lignes compactes, pas de carte par épisode.
 * « S04E05 — Children — 51 min — ✓ Vu »
 */
import { Check } from 'lucide-react'
import { useState } from 'react'
import { userMessage } from '../../data/errors'
import { library } from '../../data/library'
import { airLabel } from '../../domain/dates'
import { episodeCode, isAired } from '../../domain/progress'
import type { Episode } from '../../domain/types'
import { Section } from '../../ui/Section'
import { useToast } from '../../ui/toast-context'

interface Props {
  /** Triés par saison puis numéro. */
  episodes: readonly Episode[]
  watchedIds: ReadonlySet<number>
  /** Seule une série suivie permet de marquer des épisodes. */
  editable: boolean
  initialSeason: number | undefined
  now: Date
}

export function EpisodeList({ episodes, watchedIds, editable, initialSeason, now }: Props) {
  const seasons = [...new Set(episodes.map((episode) => episode.season))]
  const [season, setSeason] = useState(initialSeason ?? seasons[0])

  if (episodes.length === 0) {
    return (
      <Section title="Épisodes">
        <p className="text-small text-ink-muted">Aucun épisode annoncé pour l'instant.</p>
      </Section>
    )
  }

  const seasonEpisodes = episodes.filter((episode) => episode.season === season)

  return (
    <Section title="Saisons">
      {seasons.length > 1 && (
        <div role="group" aria-label="Saisons" className="mb-4 flex flex-wrap gap-2">
          {seasons.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === season}
              onClick={() => setSeason(value)}
              className={`h-9 rounded-pill px-4 text-button ${
                value === season ? 'bg-brand text-surface' : 'bg-surface text-ink-muted shadow-soft'
              }`}
            >
              Saison {value}
            </button>
          ))}
        </div>
      )}

      <ul
        aria-label={`Épisodes de la saison ${season}`}
        className="divide-y divide-border rounded-card bg-surface shadow-soft"
      >
        {seasonEpisodes.map((episode) => (
          <EpisodeRow
            key={episode.id}
            episode={episode}
            watched={watchedIds.has(episode.id)}
            editable={editable}
            now={now}
          />
        ))}
      </ul>
    </Section>
  )
}

function EpisodeRow({
  episode,
  watched,
  editable,
  now,
}: {
  episode: Episode
  watched: boolean
  editable: boolean
  now: Date
}) {
  const toast = useToast()
  const [pending, setPending] = useState(false)
  const aired = isAired(episode, now)
  const code = episodeCode(episode)

  async function toggle() {
    setPending(true)
    try {
      await library.setWatched(episode, !watched)
    } catch (error) {
      toast(userMessage(error))
    } finally {
      setPending(false)
    }
  }
  const details = [
    episode.runtime ? `${episode.runtime} min` : null,
    episode.airstamp ? airLabel(episode.airstamp, now) : 'Date inconnue',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-body text-ink">
          <span className="font-semibold">{code}</span> — {episode.name}
        </p>
        <p className={`text-caption ${aired ? 'text-ink-muted' : 'text-ink'}`}>{details}</p>
      </div>

      {editable && aired && (
        <button
          type="button"
          aria-pressed={watched}
          aria-label={`${code} vu`}
          disabled={pending}
          onClick={() => void toggle()}
          className={`flex size-9 shrink-0 items-center justify-center rounded-pill border disabled:opacity-50 ${
            watched ? 'border-progress bg-progress text-brand' : 'border-border text-ink-disabled'
          }`}
        >
          <Check aria-hidden size={18} />
        </button>
      )}
    </li>
  )
}
