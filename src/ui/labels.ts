/** Libellés d'affichage partagés. */
import type { BroadcastStatus, Episode, ShowKind } from '../domain/types'

export const kindLabel: Record<ShowKind, string> = { series: 'Série', anime: 'Anime' }

export const broadcastLabel: Record<BroadcastStatus, string | null> = {
  running: 'En diffusion',
  ended: 'Terminée',
  upcoming: 'Prochainement',
  unknown: null,
}

/** « Saison 4 · Épisode 5 · 51 min » (spécification produit §6). */
export function episodeLabel(episode: Pick<Episode, 'season' | 'number' | 'runtime'>): string {
  const parts = [`Saison ${episode.season}`, `Épisode ${episode.number}`]
  if (episode.runtime) parts.push(`${episode.runtime} min`)
  return parts.join(' · ')
}
