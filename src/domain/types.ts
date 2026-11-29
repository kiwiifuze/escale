/** Types du domaine Escale, indépendants de TVmaze et d'IndexedDB. */

export type ShowKind = 'series' | 'anime'

/** Statut de diffusion simplifié. */
export type BroadcastStatus = 'running' | 'ended' | 'upcoming' | 'unknown'

export interface Show {
  id: number
  name: string
  kind: ShowKind
  year: number | null
  posterUrl: string | null
  status: BroadcastStatus
  network: string | null
  /** Page TVmaze de la série (lien d'attribution CC BY-SA). */
  sourceUrl: string
}

export interface Episode {
  id: number
  showId: number
  season: number
  number: number
  name: string
  /** Durée en minutes. */
  runtime: number | null
  /** Date et heure de diffusion, ISO 8601 en UTC, ou null si inconnue. */
  airstamp: string | null
}

/** Réponse à la question « Où en es-tu ? » lors de l'ajout d'une série. */
export type StartingPoint =
  { kind: 'start' } | { kind: 'up-to-date' } | { kind: 'at-episode'; episodeId: number }

/** Statut de la série pour l'utilisateur, dans la bibliothèque. */
export type ViewingStatus = 'to-watch' | 'up-to-date' | 'completed'
