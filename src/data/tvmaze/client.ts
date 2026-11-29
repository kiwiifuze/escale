/**
 * Client TVmaze : seul module qui appelle l'API.
 * Toutes les réponses sont validées par Zod avant d'être converties en types du domaine.
 */
import type { z } from 'zod'
import type { Episode, Show } from '../../domain/types'
import { toEpisodes, toShow } from './mappers'
import { tvmazeSearchResponseSchema, tvmazeShowWithEpisodesSchema } from './schemas'

export const TVMAZE_BASE_URL = 'https://api.tvmaze.com'

export type TvmazeErrorKind = 'network' | 'not-found' | 'rate-limited' | 'http' | 'invalid-data'

export class TvmazeError extends Error {
  readonly kind: TvmazeErrorKind
  readonly status: number | undefined

  constructor(kind: TvmazeErrorKind, message: string, status?: number) {
    super(message)
    this.name = 'TvmazeError'
    this.kind = kind
    this.status = status
  }
}

export interface TvmazeClientOptions {
  fetch?: typeof fetch
  /** Attente entre deux essais après un 429 (injectable pour les tests). */
  sleep?: (ms: number) => Promise<void>
  /** Nombre de nouvelles tentatives après un 429. */
  maxRetries?: number
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function createTvmazeClient(options: TvmazeClientOptions = {}) {
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)
  const sleep = options.sleep ?? defaultSleep
  const maxRetries = options.maxRetries ?? 2

  async function getJson<T>(path: string, schema: z.ZodType<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      let response: Response
      try {
        response = await fetchImpl(`${TVMAZE_BASE_URL}${path}`, {
          headers: { Accept: 'application/json' },
        })
      } catch {
        throw new TvmazeError('network', 'TVmaze est injoignable. Vérifie ta connexion.')
      }

      // Limite de débit TVmaze : on patiente puis on réessaie (1 s, puis 2 s…).
      if (response.status === 429 && attempt < maxRetries) {
        await sleep(1000 * 2 ** attempt)
        continue
      }
      if (response.status === 429) {
        throw new TvmazeError(
          'rate-limited',
          'Trop de requêtes vers TVmaze. Réessaie dans un instant.',
          429,
        )
      }
      if (response.status === 404) {
        throw new TvmazeError('not-found', 'Série introuvable sur TVmaze.', 404)
      }
      if (!response.ok) {
        throw new TvmazeError('http', `TVmaze a répondu ${response.status}.`, response.status)
      }

      const parsed = schema.safeParse(await response.json())
      if (!parsed.success) {
        throw new TvmazeError('invalid-data', 'Réponse TVmaze inattendue.')
      }
      return parsed.data
    }
  }

  return {
    /** Recherche de séries par titre. Une requête vide renvoie une liste vide sans appel réseau. */
    async searchShows(query: string): Promise<Show[]> {
      const trimmed = query.trim()
      if (trimmed === '') return []
      const results = await getJson(
        `/search/shows?q=${encodeURIComponent(trimmed)}`,
        tvmazeSearchResponseSchema,
      )
      return results.map((result) => toShow(result.show))
    },

    /** Série et ses épisodes réguliers, en un seul appel. */
    async getShowWithEpisodes(showId: number): Promise<{ show: Show; episodes: Episode[] }> {
      const raw = await getJson(`/shows/${showId}?embed=episodes`, tvmazeShowWithEpisodesSchema)
      return { show: toShow(raw), episodes: toEpisodes(raw.id, raw._embedded.episodes) }
    },
  }
}

export type TvmazeClient = ReturnType<typeof createTvmazeClient>

/** Instance utilisée par l'application. */
export const tvmaze = createTvmazeClient()
