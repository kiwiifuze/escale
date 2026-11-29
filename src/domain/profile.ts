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
    if (computeProgress(item.show, item.episodes, item.watchedIds, now).status === 'completed') {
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

export type ProfileFilter = 'all' | 'in-progress' | 'completed' | 'favorites'

export interface ProfileRow<T extends RatedTrackedShow> {
  item: T
  progress: ShowProgress
}

/**
 * Séries du profil selon le filtre, par ordre alphabétique.
 * « En cours » : toute série suivie qui n'est pas terminée.
 */
export function profileRows<T extends RatedTrackedShow>(
  items: readonly T[],
  filter: ProfileFilter,
  now: Date,
): ProfileRow<T>[] {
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
          return progress.status !== 'completed'
        case 'completed':
          return progress.status === 'completed'
        case 'favorites':
          return item.favorite
      }
    })
    .sort((a, b) => a.item.show.name.localeCompare(b.item.show.name, 'fr'))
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
