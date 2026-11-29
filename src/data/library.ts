/**
 * Opérations sur la bibliothèque : seul point d'entrée des écrans vers les données.
 *
 * - Métadonnées : TVmaze, mises en cache dans IndexedDB.
 * - Données du compte (séries suivies, épisodes vus, notes) : Supabase est la source de vérité.
 *   Chaque modification est d'abord envoyée à Supabase, puis appliquée à la copie locale
 *   (affichage instantané, lecture hors ligne). Sans connexion, les modifications échouent proprement.
 */
import { initialWatchedIds, sortEpisodes } from '../domain/progress'
import { isValidRating } from '../domain/rating'
import type { Episode, StartingPoint } from '../domain/types'
import { db as defaultDb, type EscaleDatabase, type LibraryEntry, type StoredShow } from './db'

export type { LibraryEntry }
import { remote as defaultRemote, type RemoteLibrary } from './remote'
import { tvmaze as defaultClient, TvmazeError, type TvmazeClient } from './tvmaze/client'

/** Fréquence maximale de synchronisation d'une série (docs/architecture.md, §6). */
export const SYNC_MAX_AGE_MS = 12 * 60 * 60 * 1000

export interface ShowSnapshot {
  show: StoredShow
  /** Triés par saison puis numéro. */
  episodes: Episode[]
}

export interface LibraryItem extends ShowSnapshot {
  addedAt: string
  rating: number | null
  favorite: boolean
  /** Série arrêtée (elle ne plaisait plus) : progression et avis conservés. */
  stopped: boolean
  stoppedAt: string | null
  watchedIds: Set<number>
}

export interface LibraryDependencies {
  database?: EscaleDatabase
  client?: TvmazeClient
  remote?: RemoteLibrary
  clock?: () => Date
}

export interface SyncResult {
  /** Séries de cet appareil ajoutées au compte (première connexion). */
  imported: number
}

export function createLibrary({
  database = defaultDb,
  client = defaultClient,
  remote = defaultRemote,
  clock = () => new Date(),
}: LibraryDependencies = {}) {
  async function readSnapshot(showId: number): Promise<ShowSnapshot | null> {
    const show = await database.shows.get(showId)
    if (!show) return null
    const episodes = await database.episodes.where('showId').equals(showId).toArray()
    return { show, episodes: sortEpisodes(episodes) }
  }

  /** Télécharge la série et remplace ses métadonnées locales. La progression n'est pas modifiée. */
  async function syncShow(showId: number): Promise<ShowSnapshot> {
    const { show, episodes } = await client.getShowWithEpisodes(showId)
    const stored: StoredShow = { ...show, syncedAt: clock().toISOString() }

    await database.transaction('rw', database.shows, database.episodes, async () => {
      await database.shows.put(stored)
      await database.episodes.where('showId').equals(showId).delete()
      await database.episodes.bulkPut(episodes)
    })
    return { show: stored, episodes: sortEpisodes(episodes) }
  }

  /**
   * Renvoie la série depuis le cache si elle est récente, sinon la resynchronise.
   * Hors ligne, une version ancienne du cache vaut mieux qu'une erreur.
   */
  async function getShow(showId: number): Promise<ShowSnapshot> {
    const cached = await readSnapshot(showId)
    const isFresh =
      cached !== null && clock().getTime() - Date.parse(cached.show.syncedAt) < SYNC_MAX_AGE_MS
    if (cached && isFresh) return cached

    try {
      return await syncShow(showId)
    } catch (error) {
      if (cached && error instanceof TvmazeError && error.kind === 'network') return cached
      throw error
    }
  }

  // --- Compte : synchronisation ----------------------------------------------------------------

  /**
   * À la connexion : importe la bibliothèque créée sur cet appareil avant les comptes (V0.1),
   * puis remplace la copie locale par les données du compte.
   */
  async function syncFromRemote(userId: string): Promise<SyncResult> {
    const owner = (await database.meta.get('mirrorUserId'))?.value
    let imported = 0

    if (owner === undefined) {
      // Données locales sans propriétaire : bibliothèque d'avant les comptes, à rattacher au compte.
      const [shows, watched] = await Promise.all([
        database.library.toArray(),
        database.watched.toArray(),
      ])
      if (shows.length > 0) {
        await remote.importAll(shows, watched)
        imported = shows.length
      }
    }

    const { shows, watched } = await remote.fetchAll()
    await database.transaction(
      'rw',
      [database.library, database.watched, database.meta],
      async () => {
        await database.library.clear()
        await database.watched.clear()
        await database.library.bulkPut(shows)
        await database.watched.bulkPut(watched)
        await database.meta.put({ key: 'mirrorUserId', value: userId })
      },
    )

    // Récupère les infos TVmaze des séries pas encore en cache sur cet appareil.
    await refreshStaleShows()
    return { imported }
  }

  /** Compte auquel appartient la copie locale (undefined : aucun, ou bibliothèque d'avant les comptes). */
  async function accountOwner(): Promise<string | undefined> {
    return (await database.meta.get('mirrorUserId'))?.value
  }

  /** À la déconnexion : efface la copie locale des données du compte (le cache TVmaze reste). */
  async function clearAccountData(): Promise<void> {
    await database.transaction(
      'rw',
      [database.library, database.watched, database.meta],
      async () => {
        await database.library.clear()
        await database.watched.clear()
        await database.meta.clear()
      },
    )
  }

  // --- Compte : modifications (Supabase d'abord, puis copie locale) -----------------------------

  async function addToLibrary(showId: number, startingPoint: StartingPoint): Promise<void> {
    const { episodes } = await getShow(showId)
    const now = clock()
    const at = now.toISOString()
    const entry: LibraryEntry = {
      showId,
      addedAt: at,
      rating: null,
      favorite: false,
      stoppedAt: null,
    }
    const watched = initialWatchedIds(episodes, startingPoint, now).map((episodeId) => ({
      episodeId,
      showId,
      watchedAt: at,
    }))

    await remote.addShow(entry, watched)
    await database.transaction('rw', database.library, database.watched, async () => {
      await database.library.put(entry)
      await database.watched.bulkPut(watched)
    })
  }

  /** Retire la série, sa progression et ses métadonnées en cache. */
  async function removeFromLibrary(showId: number): Promise<void> {
    await remote.removeShow(showId)
    await database.transaction(
      'rw',
      [database.library, database.watched, database.shows, database.episodes],
      async () => {
        await database.library.delete(showId)
        await database.watched.where('showId').equals(showId).delete()
        await database.episodes.where('showId').equals(showId).delete()
        await database.shows.delete(showId)
      },
    )
  }

  /** Marque (ou démarque) plusieurs épisodes en une fois : compte d'abord, puis copie locale. */
  async function setWatchedMany(episodes: readonly Episode[], watched: boolean): Promise<void> {
    if (episodes.length === 0) return
    const watchedAt = clock().toISOString()
    const entries = episodes.map((episode) => ({
      episodeId: episode.id,
      showId: episode.showId,
      watchedAt,
    }))
    await remote.setWatchedMany(entries, watched)
    if (watched) await database.watched.bulkPut(entries)
    else await database.watched.bulkDelete(entries.map((entry) => entry.episodeId))
  }

  async function setWatched(episode: Episode, watched: boolean): Promise<void> {
    await setWatchedMany([episode], watched)
  }

  /** Note de 0,5 à 5 étoiles par demi-étoile, ou null pour la retirer. */
  async function setRating(showId: number, rating: number | null): Promise<void> {
    if (rating !== null && !isValidRating(rating)) {
      throw new RangeError(`Note invalide : ${rating} (attendu : 0,5 à 5 par pas de 0,5)`)
    }
    await remote.updateShow(showId, { rating })
    await database.library.update(showId, { rating })
  }

  async function setFavorite(showId: number, favorite: boolean): Promise<void> {
    await remote.updateShow(showId, { favorite })
    await database.library.update(showId, { favorite })
  }

  /**
   * Arrête une série (elle ne plaisait plus) ou la reprend. Elle reste dans la bibliothèque,
   * avec sa progression et son avis, mais sort de « À regarder », « À venir » et du calendrier.
   */
  async function setStopped(showId: number, stopped: boolean): Promise<void> {
    const stoppedAt = stopped ? clock().toISOString() : null
    await remote.updateShow(showId, { stoppedAt })
    await database.library.update(showId, { stoppedAt })
  }

  // --- Lecture (copie locale) -------------------------------------------------------------------

  /** Entrée de la bibliothèque (date d'ajout, note, coup de cœur), ou undefined si non suivie. */
  async function entry(showId: number): Promise<LibraryEntry | undefined> {
    return database.library.get(showId)
  }

  async function isInLibrary(showId: number): Promise<boolean> {
    return (await database.library.get(showId)) !== undefined
  }

  /** Ids des séries suivies (pour afficher « ✓ Suivie » dans la recherche). */
  async function followedShowIds(): Promise<Set<number>> {
    return new Set(await database.library.toCollection().primaryKeys())
  }

  /** Épisodes vus d'une série. */
  async function watchedIds(showId: number): Promise<Set<number>> {
    return new Set(await database.watched.where('showId').equals(showId).primaryKeys())
  }

  /**
   * Resynchronise les séries suivies dont le cache a plus de 12 h, une par une
   * (pour respecter la limite de débit TVmaze). Les échecs sont ignorés : le cache reste affiché.
   * Renvoie le nombre de séries mises à jour.
   */
  async function refreshStaleShows(): Promise<number> {
    const entries = await database.library.toArray()
    let refreshed = 0
    for (const { showId } of entries) {
      const show = await database.shows.get(showId)
      const isStale = !show || clock().getTime() - Date.parse(show.syncedAt) >= SYNC_MAX_AGE_MS
      if (!isStale) continue
      try {
        await syncShow(showId)
        refreshed++
      } catch {
        // Hors ligne ou TVmaze indisponible : on réessaiera à la prochaine ouverture.
      }
    }
    return refreshed
  }

  /**
   * Supprime du cache les séries consultées (recherche, page série) mais jamais ajoutées.
   * Renvoie le nombre de séries supprimées.
   */
  async function pruneUnfollowedShows(): Promise<number> {
    return database.transaction(
      'rw',
      [database.shows, database.episodes, database.library],
      async () => {
        const followed = new Set(await database.library.toCollection().primaryKeys())
        const cached = await database.shows.toCollection().primaryKeys()
        const orphans = cached.filter((showId) => !followed.has(showId))
        await database.episodes.where('showId').anyOf(orphans).delete()
        await database.shows.bulkDelete(orphans)
        return orphans.length
      },
    )
  }

  /** Toute la bibliothèque, avec la progression de chaque série. */
  async function loadLibrary(): Promise<LibraryItem[]> {
    const entries = await database.library.toArray()
    const items = await Promise.all(
      entries.map(async (entry): Promise<LibraryItem | null> => {
        const snapshot = await readSnapshot(entry.showId)
        if (!snapshot) return null
        const watched = await database.watched.where('showId').equals(entry.showId).primaryKeys()
        return {
          ...snapshot,
          addedAt: entry.addedAt,
          rating: entry.rating ?? null,
          favorite: entry.favorite ?? false,
          stopped: (entry.stoppedAt ?? null) !== null,
          stoppedAt: entry.stoppedAt ?? null,
          watchedIds: new Set(watched),
        }
      }),
    )
    return items.filter((item): item is LibraryItem => item !== null)
  }

  return {
    getShow,
    syncShow,
    syncFromRemote,
    accountOwner,
    clearAccountData,
    addToLibrary,
    removeFromLibrary,
    setWatched,
    setWatchedMany,
    setRating,
    setFavorite,
    setStopped,
    entry,
    isInLibrary,
    followedShowIds,
    watchedIds,
    refreshStaleShows,
    pruneUnfollowedShows,
    loadLibrary,
  }
}

export type Library = ReturnType<typeof createLibrary>

/** Instance utilisée par l'application. */
export const library = createLibrary()
