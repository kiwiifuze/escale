/**
 * Simulation de l'API TVmaze pour les tests de bout en bout.
 * Données synthétiques, au format de l'API, avec des dates relatives à aujourd'hui.
 */
import type { Page } from '@playwright/test'

const DAY_MS = 24 * 60 * 60 * 1000

function daysFromNow(days: number, hourUtc = 19): string {
  const date = new Date(Date.now() + days * DAY_MS)
  date.setUTCHours(hourUtc, 0, 0, 0)
  return date.toISOString()
}

interface FakeEpisode {
  id: number
  season: number
  number: number
  name: string
  runtime: number
  airstamp: string
}

interface FakeShow {
  id: number
  name: string
  genres: string[]
  premiered: string
  network: string
  status: string
  episodes: FakeEpisode[]
}

// Identifiants d'épisodes élevés : le test « plus de 1 000 épisodes vus » insère des épisodes
// fictifs aux identifiants plus bas, pour que les vrais arrivent après la première page de lecture.
export const shows: FakeShow[] = [
  {
    id: 1001,
    name: 'Le Comptoir',
    genres: ['Drama', 'Comedy'],
    premiered: '2024-03-01',
    network: 'Chaîne Test',
    status: 'Running',
    episodes: [
      {
        id: 900001,
        season: 1,
        number: 1,
        name: 'Ouverture',
        runtime: 30,
        airstamp: daysFromNow(-60),
      },
      {
        id: 900002,
        season: 1,
        number: 2,
        name: 'Le coup de feu',
        runtime: 32,
        airstamp: daysFromNow(-53),
      },
      {
        id: 900003,
        season: 1,
        number: 3,
        name: 'Fermeture',
        runtime: 35,
        airstamp: daysFromNow(-46),
      },
      {
        id: 900004,
        season: 2,
        number: 1,
        name: 'Réouverture',
        runtime: 40,
        airstamp: daysFromNow(-2),
      },
      { id: 900005, season: 2, number: 2, name: 'La carte', runtime: 38, airstamp: daysFromNow(1) },
    ],
  },
  {
    id: 1002,
    name: 'Voyage Céleste',
    genres: ['Anime', 'Fantasy'],
    premiered: '2025-10-01',
    network: 'Studio Test',
    status: 'Running',
    episodes: [
      {
        id: 900011,
        season: 1,
        number: 1,
        name: 'Le départ',
        runtime: 24,
        airstamp: daysFromNow(-14),
      },
      {
        id: 900012,
        season: 1,
        number: 2,
        name: 'La forêt',
        runtime: 24,
        airstamp: daysFromNow(-7),
      },
      { id: 900013, season: 1, number: 3, name: 'Le col', runtime: 24, airstamp: daysFromNow(4) },
    ],
  },
  // Série terminée : tous les épisodes sont sortis.
  {
    id: 1003,
    name: 'Les Phares',
    genres: ['Drama'],
    premiered: '2021-03-04',
    network: 'Chaîne Test',
    status: 'Ended',
    episodes: [1, 2, 3].map((number) => ({
      id: 900020 + number,
      season: 1,
      number,
      name: `Phare n° ${number}`,
      runtime: 52,
      airstamp: daysFromNow(-1500 + number * 7),
    })),
  },
  // Série ancienne, souvent arrêtée en cours de route dans les captures.
  {
    id: 1004,
    name: 'Brume',
    genres: ['Mystery'],
    premiered: '2019-09-12',
    network: 'Chaîne Test',
    status: 'Ended',
    episodes: [1, 2, 3, 4].map((number) => ({
      id: 900030 + number,
      season: 1,
      number,
      name: `Chapitre ${number}`,
      runtime: 45,
      airstamp: daysFromNow(-2200 + number * 7),
    })),
  },
]

function toTvmazeShow(show: FakeShow) {
  return {
    id: show.id,
    url: `https://www.tvmaze.com/shows/${show.id}/test`,
    name: show.name,
    type: 'Scripted',
    language: 'French',
    genres: show.genres,
    status: show.status,
    premiered: show.premiered,
    network: { id: 1, name: show.network },
    webChannel: null,
    image: null,
  }
}

/** Intercepte les appels TVmaze de la page. */
export async function mockTvmaze(page: Page) {
  await page.route('https://api.tvmaze.com/**', async (route) => {
    const url = new URL(route.request().url())

    if (url.pathname === '/search/shows') {
      const query = (url.searchParams.get('q') ?? '').toLowerCase()
      const results = shows
        .filter((show) => show.name.toLowerCase().includes(query))
        .map((show) => ({ score: 1, show: toTvmazeShow(show) }))
      return route.fulfill({ json: results })
    }

    const match = url.pathname.match(/^\/shows\/(\d+)$/)
    const show = shows.find((candidate) => candidate.id === Number(match?.[1]))
    if (show) {
      const episodes = show.episodes.map((episode) => ({ ...episode, type: 'regular' }))
      return route.fulfill({ json: { ...toTvmazeShow(show), _embedded: { episodes } } })
    }

    return route.fulfill({ status: 404, json: { name: 'Not Found' } })
  })
}
