/**
 * Base locale IndexedDB (Dexie).
 * - `shows`, `episodes` : cache des métadonnées TVmaze.
 * - `library`, `watched` : copie locale des données du compte (Supabase), pour un affichage
 *   instantané et la lecture hors ligne. Supabase reste la source de vérité.
 * - `meta` : à quel compte appartient la copie locale.
 */
import Dexie, { type EntityTable } from 'dexie'
import type { Episode, Show } from '../domain/types'

export interface StoredShow extends Show {
  /** Date ISO de la dernière synchronisation avec TVmaze. */
  syncedAt: string
}

export interface LibraryEntry {
  showId: number
  addedAt: string
  /** Note de 0,5 à 5 (par demi-étoile), ou null. */
  rating: number | null
  favorite: boolean
  /** Date d'arrêt de la série (elle ne plaisait plus), ou null si elle est suivie. */
  stoppedAt: string | null
}

export interface WatchedEntry {
  episodeId: number
  showId: number
  watchedAt: string
}

export interface MetaEntry {
  key: 'mirrorUserId'
  value: string
}

export class EscaleDatabase extends Dexie {
  declare shows: EntityTable<StoredShow, 'id'>
  declare episodes: EntityTable<Episode, 'id'>
  declare library: EntityTable<LibraryEntry, 'showId'>
  declare watched: EntityTable<WatchedEntry, 'episodeId'>
  declare meta: EntityTable<MetaEntry, 'key'>

  constructor(name = 'escale') {
    super(name)
    this.version(1).stores({
      shows: 'id',
      episodes: 'id, showId',
      library: 'showId',
      watched: 'episodeId, showId',
    })
    // V0.2 : table `meta`, et note + coup de cœur sur les séries suivies.
    this.version(2)
      .stores({ meta: 'key' })
      .upgrade((tx) =>
        tx
          .table('library')
          .toCollection()
          .modify((entry: Partial<LibraryEntry>) => {
            entry.rating ??= null
            entry.favorite ??= false
          }),
      )
    // Séries arrêtées.
    this.version(3).upgrade((tx) =>
      tx
        .table('library')
        .toCollection()
        .modify((entry: Partial<LibraryEntry>) => {
          entry.stoppedAt ??= null
        }),
    )
  }
}

export const db = new EscaleDatabase()
