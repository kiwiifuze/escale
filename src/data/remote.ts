/**
 * Données de l'utilisateur dans Supabase (tables user_shows et watched_episodes).
 * Le user_id est fixé par la base (auth.uid()) ; les règles RLS limitent chaque utilisateur à ses lignes.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from './supabase'

export interface RemoteShow {
  showId: number
  addedAt: string
  rating: number | null
  favorite: boolean
  /** Date d'arrêt de la série, ou null si elle est suivie. */
  stoppedAt: string | null
}

export interface RemoteWatched {
  episodeId: number
  showId: number
  watchedAt: string
}

export type RemoteErrorKind = 'network' | 'unauthorized' | 'server'

export class RemoteError extends Error {
  readonly kind: RemoteErrorKind

  constructor(kind: RemoteErrorKind, message: string) {
    super(message)
    this.name = 'RemoteError'
    this.kind = kind
  }
}

export interface RemoteLibrary {
  fetchAll(): Promise<{ shows: RemoteShow[]; watched: RemoteWatched[] }>
  /** Ajoute une série et ses épisodes déjà vus. */
  addShow(show: RemoteShow, watched: RemoteWatched[]): Promise<void>
  removeShow(showId: number): Promise<void>
  /** Marque (ou démarque) plusieurs épisodes en une fois. */
  setWatchedMany(entries: RemoteWatched[], watched: boolean): Promise<void>
  updateShow(
    showId: number,
    patch: Partial<Pick<RemoteShow, 'rating' | 'favorite' | 'stoppedAt'>>,
  ): Promise<void>
  /** Fusionne des données locales dans le compte, sans écraser l'existant. */
  importAll(shows: RemoteShow[], watched: RemoteWatched[]): Promise<void>
}

interface PostgrestLikeError {
  message: string
  code?: string
}

function toRemoteError(error: PostgrestLikeError): RemoteError {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  if (offline || /fetch|network/i.test(error.message)) {
    return new RemoteError('network', 'Connexion requise pour modifier ta bibliothèque.')
  }
  // Jeton de session absent, invalide ou expiré (codes PostgREST PGRST301 à PGRST303).
  if (error.code !== undefined && /^PGRST30[123]$/.test(error.code)) {
    return new RemoteError('unauthorized', 'Ta session a expiré. Reconnecte-toi.')
  }
  // 42501 : refus d'une règle de sécurité (RLS) de la base. Ce n'est pas un problème de session.
  return new RemoteError('server', 'Le serveur a refusé la modification. Réessaie plus tard.')
}

/** Taille d'une page de lecture : Supabase plafonne chaque réponse à 1 000 lignes (max_rows). */
export const PAGE_SIZE = 1000

/** Nombre d'épisodes par requête d'écriture groupée. */
export const WRITE_BATCH_SIZE = 200

/**
 * Lit toutes les lignes d'une table, page par page : une seule requête serait tronquée
 * à 1 000 lignes (ex. plus de 1 000 épisodes vus), ce qui rendait la copie locale incomplète.
 * L'ordre stable (clé primaire) garantit qu'aucune ligne n'est sautée ni lue deux fois.
 */
async function fetchAllPages<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: PostgrestLikeError | null }>,
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const batch = (await run(page(from, from + PAGE_SIZE - 1))) ?? []
    rows.push(...batch)
    if (batch.length < PAGE_SIZE) return rows
  }
}

/** Exécute une requête Supabase et convertit ses erreurs (y compris réseau). */
async function run<T>(
  query: PromiseLike<{ data: T; error: PostgrestLikeError | null }>,
): Promise<T> {
  let result: { data: T; error: PostgrestLikeError | null }
  try {
    result = await query
  } catch (error) {
    throw toRemoteError({ message: error instanceof Error ? error.message : String(error) })
  }
  if (result.error) throw toRemoteError(result.error)
  return result.data
}

const toShowRow = (show: RemoteShow) => ({
  show_id: show.showId,
  added_at: show.addedAt,
  rating: show.rating,
  favorite: show.favorite,
  stopped_at: show.stoppedAt,
})

const toWatchedRow = (entry: RemoteWatched) => ({
  episode_id: entry.episodeId,
  show_id: entry.showId,
  watched_at: entry.watchedAt,
})

export function createSupabaseRemote(supabase: () => SupabaseClient): RemoteLibrary {
  return {
    async fetchAll() {
      const [shows, watched] = await Promise.all([
        fetchAllPages((from, to) =>
          supabase()
            .from('user_shows')
            .select('show_id, added_at, rating, favorite, stopped_at')
            .order('show_id')
            .range(from, to),
        ),
        fetchAllPages((from, to) =>
          supabase()
            .from('watched_episodes')
            .select('episode_id, show_id, watched_at')
            .order('episode_id')
            .range(from, to),
        ),
      ])
      return {
        shows: shows.map((row) => ({
          showId: row.show_id,
          addedAt: row.added_at,
          rating: row.rating,
          favorite: row.favorite,
          stoppedAt: row.stopped_at,
        })),
        watched: watched.map((row) => ({
          episodeId: row.episode_id,
          showId: row.show_id,
          watchedAt: row.watched_at,
        })),
      }
    },

    async addShow(show, watched) {
      await run(
        supabase().from('user_shows').upsert(toShowRow(show), { onConflict: 'user_id,show_id' }),
      )
      if (watched.length > 0) {
        await run(
          supabase()
            .from('watched_episodes')
            .upsert(watched.map(toWatchedRow), { onConflict: 'user_id,episode_id' }),
        )
      }
    },

    async removeShow(showId) {
      // Les épisodes vus sont supprimés en cascade par la base.
      await run(supabase().from('user_shows').delete().eq('show_id', showId))
    },

    async setWatchedMany(entries, watched) {
      // Par paquets : une suppression liste les identifiants dans l'URL, dont la longueur est limitée.
      for (let start = 0; start < entries.length; start += WRITE_BATCH_SIZE) {
        const batch = entries.slice(start, start + WRITE_BATCH_SIZE)
        if (watched) {
          await run(
            supabase()
              .from('watched_episodes')
              .upsert(batch.map(toWatchedRow), { onConflict: 'user_id,episode_id' }),
          )
        } else {
          await run(
            supabase()
              .from('watched_episodes')
              .delete()
              .in(
                'episode_id',
                batch.map((entry) => entry.episodeId),
              ),
          )
        }
      }
    },

    async updateShow(showId, patch) {
      // Noms de colonnes de la base (snake_case) ; seuls les champs fournis sont modifiés.
      const columns = {
        ...(patch.rating !== undefined && { rating: patch.rating }),
        ...(patch.favorite !== undefined && { favorite: patch.favorite }),
        ...(patch.stoppedAt !== undefined && { stopped_at: patch.stoppedAt }),
      }
      await run(supabase().from('user_shows').update(columns).eq('show_id', showId))
    },

    async importAll(shows, watched) {
      if (shows.length > 0) {
        await run(
          supabase().from('user_shows').upsert(shows.map(toShowRow), {
            onConflict: 'user_id,show_id',
            ignoreDuplicates: true,
          }),
        )
      }
      if (watched.length > 0) {
        await run(
          supabase().from('watched_episodes').upsert(watched.map(toWatchedRow), {
            onConflict: 'user_id,episode_id',
            ignoreDuplicates: true,
          }),
        )
      }
    },
  }
}

/** Instance utilisée par l'application. */
export const remote: RemoteLibrary = createSupabaseRemote(getSupabase)
