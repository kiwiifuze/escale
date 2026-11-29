/**
 * Saisons et épisodes (UX §6-7) : lignes compactes, pas de carte par épisode.
 * « S04E05 — Children — 51 min — ✓ Vu »
 *
 * Marquer un épisode comme vu propose de marquer aussi les épisodes précédents non vus ;
 * le démarquer propose de démarquer aussi les épisodes suivants vus. La proposition s'affiche
 * sous l'épisode, sans modale (UX §10).
 */
import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { userMessage } from '../../data/errors'
import { library } from '../../data/library'
import { airLabel } from '../../domain/dates'
import { episodeCode, isAired, unwatchedBefore, watchedAfter } from '../../domain/progress'
import type { Episode } from '../../domain/types'
import { Button } from '../../ui/Button'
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

/** Proposition affichée sous un épisode qu'on vient de marquer ou démarquer. */
interface Suggestion {
  episodeId: number
  /** true : marquer les précédents comme vus ; false : démarquer les suivants. */
  watched: boolean
  episodes: Episode[]
}

export function EpisodeList({ episodes, watchedIds, editable, initialSeason, now }: Props) {
  const toast = useToast()
  const seasons = [...new Set(episodes.map((episode) => episode.season))]
  const [season, setSeason] = useState(initialSeason ?? seasons[0])
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(new Set())
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null)

  if (episodes.length === 0) {
    return (
      <Section title="Épisodes">
        <p className="text-small text-ink-muted">Aucun épisode annoncé pour l'instant.</p>
      </Section>
    )
  }

  async function save(targets: readonly Episode[], watched: boolean): Promise<boolean> {
    const ids = targets.map((episode) => episode.id)
    setPendingIds((current) => new Set([...current, ...ids]))
    try {
      await library.setWatchedMany(targets, watched)
      return true
    } catch (error) {
      toast(userMessage(error))
      return false
    } finally {
      setPendingIds((current) => new Set([...current].filter((id) => !ids.includes(id))))
    }
  }

  async function toggle(episode: Episode) {
    const watched = !watchedIds.has(episode.id)
    // Calculé avant l'enregistrement, à partir de l'état affiché.
    const related = watched
      ? unwatchedBefore(episodes, episode.id, watchedIds, now)
      : watchedAfter(episodes, episode.id, watchedIds)
    setSuggestion(null)
    if ((await save([episode], watched)) && related.length > 0) {
      setSuggestion({ episodeId: episode.id, watched, episodes: related })
    }
  }

  async function applySuggestion(current: Suggestion) {
    setSuggestion(null)
    if (await save(current.episodes, current.watched)) {
      const count = current.episodes.length
      toast(
        current.watched
          ? `${count} ${count === 1 ? 'épisode marqué comme vu' : 'épisodes marqués comme vus'}.`
          : `${count} ${count === 1 ? 'épisode marqué comme non vu' : 'épisodes marqués comme non vus'}.`,
      )
    }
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
              onClick={() => {
                setSeason(value)
                setSuggestion(null)
              }}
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
            pending={pendingIds.has(episode.id)}
            now={now}
            onToggle={() => void toggle(episode)}
            suggestion={
              suggestion?.episodeId === episode.id ? (
                <SuggestionBar
                  suggestion={suggestion}
                  onAccept={() => void applySuggestion(suggestion)}
                  onDismiss={() => setSuggestion(null)}
                />
              ) : null
            }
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
  pending,
  now,
  onToggle,
  suggestion,
}: {
  episode: Episode
  watched: boolean
  editable: boolean
  pending: boolean
  now: Date
  onToggle: () => void
  suggestion: ReactNode
}) {
  const aired = isAired(episode, now)
  const code = episodeCode(episode)
  const details = [
    episode.runtime ? `${episode.runtime} min` : null,
    episode.airstamp ? airLabel(episode.airstamp, now) : 'Date inconnue',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <li className="px-3 py-2">
      <div className="flex items-center gap-3">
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
            onClick={onToggle}
            className={`flex size-9 shrink-0 items-center justify-center rounded-pill border disabled:opacity-50 ${
              watched ? 'border-progress bg-progress text-brand' : 'border-border text-ink-disabled'
            }`}
          >
            <Check aria-hidden size={18} />
          </button>
        )}
      </div>
      {suggestion}
    </li>
  )
}

function SuggestionBar({
  suggestion,
  onAccept,
  onDismiss,
}: {
  suggestion: Suggestion
  onAccept: () => void
  onDismiss: () => void
}) {
  const count = suggestion.episodes.length
  const question = suggestion.watched
    ? count === 1
      ? 'Marquer aussi l’épisode précédent comme vu ?'
      : `Marquer aussi les ${count} épisodes précédents comme vus ?`
    : count === 1
      ? 'Marquer aussi l’épisode suivant comme non vu ?'
      : `Marquer aussi les ${count} épisodes suivants comme non vus ?`

  return (
    <div role="group" aria-label={question} className="mt-2 rounded-input bg-background px-3 py-2">
      <p className="text-small text-ink">{question}</p>
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" className="h-9 px-3" onClick={onDismiss}>
          Non
        </Button>
        <Button className="h-9 px-5" onClick={onAccept}>
          Oui
        </Button>
      </div>
    </div>
  )
}
