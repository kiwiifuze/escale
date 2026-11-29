/**
 * Règles de progression (docs/architecture.md, §5).
 * Fonctions pures : la date courante `now` est toujours passée en paramètre.
 */
import type { Episode, Show, StartingPoint, ViewingStatus } from './types'

/** Durée pendant laquelle un épisode sorti est signalé « Nouvel épisode ». */
export const NEW_EPISODE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

/** Trie par saison puis numéro, sans modifier le tableau reçu. */
export function sortEpisodes(episodes: readonly Episode[]): Episode[] {
  return [...episodes].sort((a, b) => a.season - b.season || a.number - b.number)
}

/** Un épisode est diffusé si sa date est passée. Sans date, il n'est pas considéré comme diffusé. */
export function isAired(episode: Episode, now: Date): boolean {
  return episode.airstamp !== null && Date.parse(episode.airstamp) <= now.getTime()
}

export interface ShowProgress {
  airedCount: number
  watchedAiredCount: number
  /** Épisodes vus ÷ épisodes diffusés, entre 0 et 1. */
  ratio: number
  /** Premier épisode diffusé non vu. */
  nextToWatch: Episode | null
  /** Prochain épisode pas encore diffusé (avec date connue). */
  nextUpcoming: Episode | null
  status: ViewingStatus
  /** Le prochain épisode à regarder est sorti il y a moins de 7 jours. */
  hasNewEpisode: boolean
}

export function computeProgress(
  show: Pick<Show, 'status'>,
  episodes: readonly Episode[],
  watchedIds: ReadonlySet<number>,
  now: Date,
): ShowProgress {
  const sorted = sortEpisodes(episodes)
  const aired = sorted.filter((episode) => isAired(episode, now))
  const watchedAiredCount = aired.filter((episode) => watchedIds.has(episode.id)).length
  const nextToWatch = aired.find((episode) => !watchedIds.has(episode.id)) ?? null
  const nextUpcoming =
    sorted.find((episode) => episode.airstamp !== null && !isAired(episode, now)) ?? null

  return {
    airedCount: aired.length,
    watchedAiredCount,
    ratio: aired.length === 0 ? 0 : watchedAiredCount / aired.length,
    nextToWatch,
    nextUpcoming,
    status: viewingStatus(show, aired.length, nextToWatch),
    hasNewEpisode:
      nextToWatch !== null &&
      nextToWatch.airstamp !== null &&
      now.getTime() - Date.parse(nextToWatch.airstamp) < NEW_EPISODE_WINDOW_MS,
  }
}

function viewingStatus(
  show: Pick<Show, 'status'>,
  airedCount: number,
  nextToWatch: Episode | null,
): ViewingStatus {
  if (nextToWatch !== null) return 'to-watch'
  if (show.status === 'ended' && airedCount > 0) return 'completed'
  return 'up-to-date'
}

/** Faut-il demander « Où en es-tu ? » à l'ajout ? Oui dès qu'un épisode est déjà sorti. */
export function needsStartingPoint(episodes: readonly Episode[], now: Date): boolean {
  return episodes.some((episode) => isAired(episode, now))
}

/**
 * Épisodes à marquer comme vus à l'ajout, selon la réponse à « Où en es-tu ? ».
 * `at-episode` : l'épisode choisi est le prochain à regarder ; tous ceux d'avant sont vus.
 */
export function initialWatchedIds(
  episodes: readonly Episode[],
  startingPoint: StartingPoint,
  now: Date,
): number[] {
  const sorted = sortEpisodes(episodes)

  switch (startingPoint.kind) {
    case 'start':
      return []
    case 'up-to-date':
      return sorted.filter((episode) => isAired(episode, now)).map((episode) => episode.id)
    case 'at-episode': {
      const index = sorted.findIndex((episode) => episode.id === startingPoint.episodeId)
      if (index === -1) {
        throw new Error(`Épisode ${startingPoint.episodeId} introuvable dans cette série`)
      }
      return sorted.slice(0, index).map((episode) => episode.id)
    }
  }
}

/**
 * Saison ouverte par défaut sur la page série : celle du prochain épisode à regarder,
 * sinon celle de la prochaine sortie, sinon la dernière (série terminée ou à jour).
 */
export function defaultSeason(
  episodes: readonly Episode[],
  progress: Pick<ShowProgress, 'nextToWatch' | 'nextUpcoming'>,
): number | undefined {
  if (progress.nextToWatch) return progress.nextToWatch.season
  if (progress.nextUpcoming) return progress.nextUpcoming.season
  if (episodes.length === 0) return undefined
  return Math.max(...episodes.map((episode) => episode.season))
}

/** Épisodes déjà sortis, placés avant `episodeId` et pas encore vus (toutes saisons confondues). */
export function unwatchedBefore(
  episodes: readonly Episode[],
  episodeId: number,
  watchedIds: ReadonlySet<number>,
  now: Date,
): Episode[] {
  const sorted = sortEpisodes(episodes)
  const index = sorted.findIndex((episode) => episode.id === episodeId)
  if (index === -1) return []
  return sorted
    .slice(0, index)
    .filter((episode) => isAired(episode, now) && !watchedIds.has(episode.id))
}

/** Épisodes placés après `episodeId` et marqués comme vus (toutes saisons confondues). */
export function watchedAfter(
  episodes: readonly Episode[],
  episodeId: number,
  watchedIds: ReadonlySet<number>,
): Episode[] {
  const sorted = sortEpisodes(episodes)
  const index = sorted.findIndex((episode) => episode.id === episodeId)
  if (index === -1) return []
  return sorted.slice(index + 1).filter((episode) => watchedIds.has(episode.id))
}

/** Libellé court d'un épisode, ex. « S04E05 ». */
export function episodeCode(episode: Pick<Episode, 'season' | 'number'>): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `S${pad(episode.season)}E${pad(episode.number)}`
}
