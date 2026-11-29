import { describe, expect, it, vi } from 'vitest'
import { createTvmazeClient, TvmazeError } from './client'

/** Réponses synthétiques au format TVmaze (aucun appel réseau réel). */
const rawShow = {
  id: 42,
  url: 'http://www.tvmaze.com/shows/42/serie-test',
  name: 'Série Test',
  type: 'Animation',
  language: 'Japanese',
  genres: ['Action', 'Anime'],
  status: 'Running',
  premiered: '2023-09-29',
  network: { id: 1, name: 'NTV', country: { timezone: 'Asia/Tokyo' } },
  webChannel: null,
  image: { medium: 'http://static.tvmaze.com/poster.jpg', original: null },
  summary: '<p>Ignoré</p>',
}

const rawEpisodes = [
  {
    id: 101,
    name: 'Début',
    season: 1,
    number: 1,
    type: 'regular',
    runtime: 24,
    airstamp: '2023-09-29T14:00:00+00:00',
  },
  {
    id: 102,
    name: '',
    season: 1,
    number: 2,
    type: 'regular',
    runtime: null,
    airstamp: '2023-10-06T14:00:00+00:00',
  },
  {
    id: 199,
    name: 'Spécial',
    season: 1,
    number: null,
    type: 'significant_special',
    runtime: 30,
    airstamp: '2023-12-25T14:00:00+00:00',
  },
  { id: 201, name: 'À venir', season: 2, number: 1, type: 'regular', runtime: 24, airstamp: null },
]

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function clientWith(...responses: Array<Response | Error>) {
  const fetchMock = vi.fn<typeof fetch>()
  for (const response of responses) {
    if (response instanceof Error) fetchMock.mockRejectedValueOnce(response)
    else fetchMock.mockResolvedValueOnce(response)
  }
  const sleep = vi.fn(async () => {})
  return { client: createTvmazeClient({ fetch: fetchMock, sleep }), fetchMock, sleep }
}

describe('searchShows', () => {
  it('appelle la recherche et convertit les résultats', async () => {
    const { client, fetchMock } = clientWith(jsonResponse([{ score: 0.9, show: rawShow }]))

    const shows = await client.searchShows('  série test ')

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.tvmaze.com/search/shows?q=s%C3%A9rie%20test',
      expect.anything(),
    )
    expect(shows).toEqual([
      {
        id: 42,
        name: 'Série Test',
        kind: 'anime',
        year: 2023,
        posterUrl: 'https://static.tvmaze.com/poster.jpg',
        status: 'running',
        network: 'NTV',
        sourceUrl: 'https://www.tvmaze.com/shows/42/serie-test',
      },
    ])
  })

  it('ne fait aucun appel pour une recherche vide', async () => {
    const { client, fetchMock } = clientWith()
    expect(await client.searchShows('   ')).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('classe une série sans genre Anime comme série, chaîne web en repli', async () => {
    const show = {
      ...rawShow,
      genres: ['Drama'],
      network: null,
      webChannel: { name: 'Hulu' },
      status: 'Ended',
      premiered: null,
      image: null,
    }
    const { client } = clientWith(jsonResponse([{ score: 1, show }]))

    const [result] = await client.searchShows('x')

    expect(result).toMatchObject({
      kind: 'series',
      network: 'Hulu',
      status: 'ended',
      year: null,
      posterUrl: null,
    })
  })
})

describe('getShowWithEpisodes', () => {
  it('garde les épisodes réguliers et normalise les champs', async () => {
    const { client, fetchMock } = clientWith(
      jsonResponse({ ...rawShow, _embedded: { episodes: rawEpisodes } }),
    )

    const { show, episodes } = await client.getShowWithEpisodes(42)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.tvmaze.com/shows/42?embed=episodes')
    expect(show.id).toBe(42)
    expect(episodes.map((episode) => episode.id)).toEqual([101, 102, 201])
    expect(episodes[0]).toEqual({
      id: 101,
      showId: 42,
      season: 1,
      number: 1,
      name: 'Début',
      runtime: 24,
      airstamp: '2023-09-29T14:00:00.000Z',
    })
    expect(episodes[1]).toMatchObject({ name: 'Épisode 2', runtime: null })
    expect(episodes[2]).toMatchObject({ airstamp: null })
  })
})

describe('erreurs', () => {
  it('réessaie après un 429 puis réussit', async () => {
    const { client, fetchMock, sleep } = clientWith(
      new Response(null, { status: 429 }),
      jsonResponse([]),
    )

    await expect(client.searchShows('x')).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(sleep).toHaveBeenCalledWith(1000)
  })

  it('abandonne après trop de 429', async () => {
    const { client, sleep } = clientWith(
      new Response(null, { status: 429 }),
      new Response(null, { status: 429 }),
      new Response(null, { status: 429 }),
    )

    await expect(client.searchShows('x')).rejects.toMatchObject({
      kind: 'rate-limited',
      status: 429,
    })
    expect(sleep.mock.calls).toEqual([[1000], [2000]])
  })

  it('signale une série introuvable', async () => {
    const { client } = clientWith(new Response(null, { status: 404 }))
    await expect(client.getShowWithEpisodes(1)).rejects.toMatchObject({ kind: 'not-found' })
  })

  it('signale une erreur serveur', async () => {
    const { client } = clientWith(new Response(null, { status: 503 }))
    await expect(client.searchShows('x')).rejects.toMatchObject({ kind: 'http', status: 503 })
  })

  it('signale une panne réseau', async () => {
    const { client } = clientWith(new TypeError('Failed to fetch'))
    const error = await client.searchShows('x').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(TvmazeError)
    expect(error).toMatchObject({ kind: 'network' })
  })

  it('rejette une réponse au format inattendu', async () => {
    const { client } = clientWith(jsonResponse({ not: 'a list' }))
    await expect(client.searchShows('x')).rejects.toMatchObject({ kind: 'invalid-data' })
  })
})
