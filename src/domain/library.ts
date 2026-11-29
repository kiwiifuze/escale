/**
 * Regroupement de la bibliothèque en sections (spécification produit §7, UX §3).
 */
import { computeProgress, type ShowProgress } from './progress'
import type { Episode, Show } from './types'

export interface TrackedShow {
  show: Show
  episodes: readonly Episode[]
  watchedIds: ReadonlySet<number>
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
}

export function groupLibrary<T extends TrackedShow>(
  items: readonly T[],
  now: Date,
): LibrarySections<T> {
  const views = items.map((item) => ({
    item,
    progress: computeProgress(item.show, item.episodes, item.watchedIds, now),
  }))
  const byName = (a: TrackedShowView<T>, b: TrackedShowView<T>) =>
    a.item.show.name.localeCompare(b.item.show.name, 'fr')

  const toWatch = views
    .filter((view) => view.progress.status === 'to-watch')
    .sort(
      (a, b) =>
        // Nouveaux épisodes d'abord, puis la sortie la plus récente, puis par nom.
        Number(b.progress.hasNewEpisode) - Number(a.progress.hasNewEpisode) ||
        airTime(b.progress.nextToWatch) - airTime(a.progress.nextToWatch) ||
        byName(a, b),
    )

  // Une série peut à la fois avoir des épisodes à regarder et une prochaine sortie (maquette).
  const upcoming = views
    .filter((view) => view.progress.nextUpcoming !== null)
    .sort((a, b) => airTime(a.progress.nextUpcoming) - airTime(b.progress.nextUpcoming))

  const upToDate = views
    .filter((view) => view.progress.status === 'up-to-date' && view.progress.nextUpcoming === null)
    .sort(byName)

  const completed = views.filter((view) => view.progress.status === 'completed').sort(byName)

  return { toWatch, upcoming, upToDate, completed }
}

function airTime(episode: Episode | null): number {
  return episode?.airstamp ? Date.parse(episode.airstamp) : 0
}
