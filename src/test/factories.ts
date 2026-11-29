import type { Episode, Show } from '../domain/types'

/** Données de test synthétiques (aucune donnée réelle). */

export function makeShow(overrides: Partial<Show> = {}): Show {
  return {
    id: 1,
    name: 'Série de test',
    kind: 'series',
    year: 2024,
    posterUrl: null,
    status: 'running',
    network: 'Chaîne',
    sourceUrl: 'https://www.tvmaze.com/shows/1/serie-de-test',
    ...overrides,
  }
}

export function makeEpisode(overrides: Partial<Episode> & Pick<Episode, 'id'>): Episode {
  return {
    showId: 1,
    season: 1,
    number: overrides.id,
    name: `Épisode ${overrides.id}`,
    runtime: 45,
    airstamp: '2025-01-01T20:00:00+00:00',
    ...overrides,
  }
}
