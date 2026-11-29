import { airLabel } from '../../domain/dates'
import { episodeCode, type ShowProgress } from '../../domain/progress'
import { Badge, NewEpisodeMark } from '../../ui/Badge'
import { ProgressBar } from '../../ui/ProgressBar'

/** Progression et prochain épisode d'une série suivie. */
export function ProgressSummary({ progress, now }: { progress: ShowProgress; now: Date }) {
  const { nextToWatch, nextUpcoming } = progress

  return (
    <section aria-label="Progression" className="mb-8 rounded-card bg-surface p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between text-small text-ink-muted">
        <span>
          {progress.watchedAiredCount} / {progress.airedCount} épisodes vus
        </span>
        {progress.status === 'up-to-date' && <Badge tone="progress">À jour</Badge>}
        {progress.status === 'completed' && <Badge tone="progress">Série terminée</Badge>}
      </div>
      <ProgressBar
        ratio={progress.ratio}
        label={`${progress.watchedAiredCount} épisodes vus sur ${progress.airedCount}`}
      />

      {nextToWatch && (
        <div className="mt-4">
          <p className="text-caption text-ink-muted">Prochain épisode</p>
          <p className="text-body-lg text-ink">
            {episodeCode(nextToWatch)} — {nextToWatch.name}
          </p>
          {progress.hasNewEpisode && <NewEpisodeMark />}
        </div>
      )}

      {nextUpcoming?.airstamp && (
        <div className="mt-4 flex items-center justify-between gap-2">
          <p className="text-small text-ink">
            <span className="text-ink-muted">Prochaine sortie : </span>
            {episodeCode(nextUpcoming)}
          </p>
          <Badge tone="info">
            <time dateTime={nextUpcoming.airstamp}>{airLabel(nextUpcoming.airstamp, now)}</time>
          </Badge>
        </div>
      )}
    </section>
  )
}
