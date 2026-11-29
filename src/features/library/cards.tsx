/** Cartes de la bibliothèque. Chaque carte est entièrement cliquable (UX §3). */
import { Link } from 'react-router'
import { showPath } from '../../app/paths'
import type { LibraryItem } from '../../data/library'
import { airLabel } from '../../domain/dates'
import type { TrackedShowView } from '../../domain/library'
import { Badge, NewEpisodeMark } from '../../ui/Badge'
import { episodeLabel } from '../../ui/labels'
import { Poster } from '../../ui/Poster'
import { ProgressBar } from '../../ui/ProgressBar'
import { RatingBadge } from '../../ui/RatingControl'

type View = TrackedShowView<LibraryItem>

/** « À regarder » : poster, titre, prochain épisode, nouvel épisode, progression. */
export function SeriesCard({ view: { item, progress } }: { view: View }) {
  const next = progress.nextToWatch

  return (
    <Link
      to={showPath(item.show.id)}
      aria-label={item.show.name}
      className="flex gap-3 rounded-card bg-surface p-3 shadow-soft"
    >
      <Poster src={item.show.posterUrl} size="library" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate text-h3 text-ink">{item.show.name}</h3>
          <RatingBadge rating={item.rating} favorite={item.favorite} />
        </div>
        {next && <p className="text-small text-ink-muted">{episodeLabel(next)}</p>}
        {progress.hasNewEpisode && <NewEpisodeMark />}
        <div className="mt-auto">
          <ProgressBar
            ratio={progress.ratio}
            label={`${progress.watchedAiredCount} épisodes vus sur ${progress.airedCount}`}
          />
        </div>
      </div>
    </Link>
  )
}

/** « À venir » : prochain épisode avec sa date et son heure. */
export function UpcomingCard({ view: { item, progress }, now }: { view: View; now: Date }) {
  const episode = progress.nextUpcoming
  if (!episode?.airstamp) return null

  return (
    <Link
      to={showPath(item.show.id)}
      aria-label={item.show.name}
      className="flex gap-3 rounded-card bg-surface p-3 shadow-soft"
    >
      <Poster src={item.show.posterUrl} size="search" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="truncate text-h3 text-ink">{item.show.name}</h3>
        <p className="text-small text-ink-muted">{episodeLabel(episode)}</p>
        <div className="mt-auto self-end">
          <Badge tone="info">
            <time dateTime={episode.airstamp}>{airLabel(episode.airstamp, now)}</time>
          </Badge>
        </div>
      </div>
    </Link>
  )
}
