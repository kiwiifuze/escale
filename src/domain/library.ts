/**
 * Regroupement de la bibliothèque en sections (spécification produit §7, UX §3).
 */
import { computeProgress, type ShowProgress } from './progress'
import type { Episode, Show } from './types'

export interface TrackedShow {
  show: Show
  episodes: readonly Episode[]
  watchedIds: ReadonlySet<number>
  /** Série arrêtée par l'utilisateur (elle ne lui plaisait plus) : progression conservée. */
  stopped?: boolean
}

export interface TrackedShowView<T extends TrackedShow> {
  item: T
  progress: ShowProgress
}

export interface LibrarySections<T extends TrackedShow> {
  /** Séries avec au moins un épisode sorti non vu. */
  toWatch: TrackedShowView<T>[]
  /** Prochains épisodes datés, du plus proche au plus lointain. */
  upcoming: TrackedShowView<T>[]
  /** Séries à jour sans prochaine sortie connue. */
  upToDate: TrackedShowView<T>[]
  /** Séries finies et entièrement vues. */
  completed: TrackedShowView<T>[]
  /** Séries arrêtées : hors de toutes les autres sections, quel que soit leur avancement. */
  stopped: TrackedShowView<T>[]
}

export function groupLibrary<T extends TrackedShow>(
  items: readonly T[],
  now: Date,
): LibrarySections<T> {
  const byName = (a: TrackedShowView<T>, b: TrackedShowView<T>) =>
    a.item.show.name.localeCompare(b.item.show.name, 'fr')
  const views = items.map((item) => ({
    item,
    progress: computeProgress(item.show, item.episodes, item.watchedIds, now),
  }))
  // Une série arrêtée est un choix explicite : elle ne réclame plus d'attention.
  const followed = views.filter((view) => !view.item.stopped)

  const toWatch = followed
    .filter((view) => view.progress.status === 'to-watch')
    .sort(
      (a, b) =>
        // Nouveaux épisodes d'abord, puis la sortie la plus récente, puis par nom.
        Number(b.progress.hasNewEpisode) - Number(a.progress.hasNewEpisode) ||
        airTime(b.progress.nextToWatch) - airTime(a.progress.nextToWatch) ||
        byName(a, b),
    )

  // Une série peut à la fois avoir des épisodes à regarder et une prochaine sortie (maquette).
  const upcoming = followed
    .filter((view) => view.progress.nextUpcoming !== null)
    .sort((a, b) => airTime(a.progress.nextUpcoming) - airTime(b.progress.nextUpcoming))

  const upToDate = followed
    .filter((view) => view.progress.status === 'up-to-date' && view.progress.nextUpcoming === null)
    .sort(byName)

  const completed = followed.filter((view) => view.progress.status === 'completed').sort(byName)

  const stopped = views.filter((view) => view.item.stopped).sort(byName)

  return { toWatch, upcoming, upToDate, completed, stopped }
}

function airTime(episode: Episode | null): number {
  return episode?.airstamp ? Date.parse(episode.airstamp) : 0
}
