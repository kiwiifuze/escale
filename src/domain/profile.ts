/**
 * Profil : statistiques personnelles et liste filtrable de toutes les séries suivies.
 * Fonctions pures, la date courante est passée en paramètre.
 */
import type { TrackedShow } from './library'
import { computeProgress, type ShowProgress } from './progress'

export interface RatedTrackedShow extends TrackedShow {
  rating: number | null
  favorite: boolean
}

export interface ProfileStats {
  followedCount: number
  /** Épisodes marqués vus (parmi les épisodes connus des séries suivies). */
  watchedEpisodes: number
  /** Somme des durées des épisodes vus, en minutes (épisodes sans durée ignorés). */
  watchTimeMinutes: number
  completedCount: number
  favoritesCount: number
  ratedCount: number
  /** Moyenne des notes données, ou null sans aucune note. */
  averageRating: number | null
}

export function computeStats(items: readonly RatedTrackedShow[], now: Date): ProfileStats {
  let watchedEpisodes = 0
  let watchTimeMinutes = 0
  let completedCount = 0
  const ratings: number[] = []

  for (const item of items) {
    for (const episode of item.episodes) {
      if (!item.watchedIds.has(episode.id)) continue
      watchedEpisodes++
      watchTimeMinutes += episode.runtime ?? 0
    }
    const completed =
      computeProgress(item.show, item.episodes, item.watchedIds, now).status === 'completed'
    // Une série arrêtée n'est pas « terminée », même si tous les épisodes connus sont vus.
    if (completed && !item.stopped) {
      completedCount++
    }
    if (item.rating !== null) ratings.push(item.rating)
  }

  return {
    followedCount: items.length,
    watchedEpisodes,
    watchTimeMinutes,
    completedCount,
    favoritesCount: items.filter((item) => item.favorite).length,
    ratedCount: ratings.length,
    averageRating:
      ratings.length === 0 ? null : ratings.reduce((sum, value) => sum + value, 0) / ratings.length,
  }
}

/**
 * Filtres de « Mes séries ». Une série arrêtée n'est ni « en cours » ni « terminée » :
 * elle a son propre filtre (même logique que les sections de la bibliothèque).
 */
export type ProfileFilter = 'all' | 'in-progress' | 'completed' | 'stopped' | 'favorites'

export interface ProfileRow<T extends RatedTrackedShow> {
  item: T
  progress: ShowProgress
}

/**
 * Tri de « Mes séries » :
 * - `name` : ordre alphabétique ;
 * - `release` : date de sortie (premier épisode diffusé, sinon année), plus récentes d'abord ;
 * - `rating` : meilleures notes d'abord, séries non notées à la fin.
 * À égalité, ordre alphabétique.
 */
export type ProfileSort = 'name' | 'release' | 'rating'

/** Date de sortie d'une série : premier épisode daté, sinon 1er janvier de son année, sinon null. */
export function releaseTime(item: RatedTrackedShow): number | null {
  const airstamps = item.episodes
    .map((episode) => (episode.airstamp ? Date.parse(episode.airstamp) : Number.NaN))
    .filter((time) => !Number.isNaN(time))
  if (airstamps.length > 0) return Math.min(...airstamps)
  return item.show.year === null ? null : Date.UTC(item.show.year, 0, 1)
}

/** Compare deux valeurs « plus grande d'abord », les valeurs absentes en dernier. */
function descendingNullsLast(a: number | null, b: number | null): number {
  if (a === b) return 0
  if (a === null) return 1
  if (b === null) return -1
  return b - a
}

/**
 * Séries du profil selon le filtre et le tri (alphabétique par défaut).
 * « En cours » : toute série suivie qui n'est pas terminée.
 */
export function profileRows<T extends RatedTrackedShow>(
  items: readonly T[],
  filter: ProfileFilter,
  now: Date,
  sort: ProfileSort = 'name',
): ProfileRow<T>[] {
  const byName = (a: ProfileRow<T>, b: ProfileRow<T>) =>
    a.item.show.name.localeCompare(b.item.show.name, 'fr')
  const compare: Record<ProfileSort, (a: ProfileRow<T>, b: ProfileRow<T>) => number> = {
    name: byName,
    release: (a, b) =>
      descendingNullsLast(releaseTime(a.item), releaseTime(b.item)) || byName(a, b),
    rating: (a, b) => descendingNullsLast(a.item.rating, b.item.rating) || byName(a, b),
  }

  return items
    .map((item) => ({
      item,
      progress: computeProgress(item.show, item.episodes, item.watchedIds, now),
    }))
    .filter(({ item, progress }) => {
      switch (filter) {
        case 'all':
          return true
        case 'in-progress':
          return !item.stopped && progress.status !== 'completed'
        case 'completed':
          return !item.stopped && progress.status === 'completed'
        case 'stopped':
          return item.stopped === true
        case 'favorites':
          return item.favorite
      }
    })
    .sort(compare[sort])
}

/** Durée lisible : « 45 min », « 12 h 30 », « 3 j 4 h ». */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes))
  if (total < 60) return `${total} min`

  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours < 24) return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, '0')}`

  const days = Math.floor(hours / 24)
  const restHours = hours % 24
  return restHours === 0 ? `${days} j` : `${days} j ${restHours} h`
}
