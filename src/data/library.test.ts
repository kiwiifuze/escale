import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeEpisode, makeShow } from '../test/factories'
import { fakeRemote } from '../test/fakes'
import { EscaleDatabase } from './db'
import { createLibrary, SYNC_MAX_AGE_MS } from './library'
import { TvmazeError, type TvmazeClient } from './tvmaze/client'

const NOW = new Date('2026-06-15T12:00:00Z')

const show = makeShow({ id: 7 })
const episodes = [
  makeEpisode({ id: 3, showId: 7, season: 2, number: 1, airstamp: '2026-06-14T20:00:00Z' }),
  makeEpisode({ id: 1, showId: 7, season: 1, number: 1, airstamp: '2026-01-01T20:00:00Z' }),
  makeEpisode({ id: 2, showId: 7, season: 1, number: 2, airstamp: '2026-01-08T20:00:00Z' }),
  makeEpisode({ id: 4, showId: 7, season: 2, number: 2, airstamp: '2026-06-21T20:00:00Z' }),
]

let database: EscaleDatabase
let now: Date
let getShowWithEpisodes: ReturnType<typeof vi.fn<TvmazeClient['getShowWithEpisodes']>>

function setup() {
  const client = { searchShows: vi.fn(), getShowWithEpisodes } as unknown as TvmazeClient
  return createLibrary({ database, client, remote: fakeRemote, clock: () => now })
}

beforeEach(() => {
  database = new EscaleDatabase(`escale-test-${crypto.randomUUID()}`)
  now = NOW
  getShowWithEpisodes = vi.fn<TvmazeClient['getShowWithEpisodes']>()
  getShowWithEpisodes.mockResolvedValue({ show, episodes })
})

afterEach(async () => {
  await database.delete()
})

describe('getShow', () => {
  it('synchronise puis sert le cache tant qu’il est récent', async () => {
    const library = setup()

    const first = await library.getShow(7)
    const second = await library.getShow(7)

    expect(getShowWithEpisodes).toHaveBeenCalledTimes(1)
    expect(first.episodes.map((episode) => episode.id)).toEqual([1, 2, 3, 4])
    expect(second.show.syncedAt).toBe(NOW.toISOString())
  })

  it('resynchronise un cache trop ancien et remplace les épisodes', async () => {
    const library = setup()
    await library.getShow(7)

    now = new Date(NOW.getTime() + SYNC_MAX_AGE_MS + 1)
    getShowWithEpisodes.mockResolvedValue({ show, episodes: episodes.slice(0, 2) })
    const refreshed = await library.getShow(7)

    expect(getShowWithEpisodes).toHaveBeenCalledTimes(2)
    expect(refreshed.episodes.map((episode) => episode.id)).toEqual([1, 3])
    expect(await database.episodes.count()).toBe(2)
  })

  it('hors ligne, sert un cache ancien plutôt qu’une erreur', async () => {
    const library = setup()
    await library.getShow(7)

    now = new Date(NOW.getTime() + SYNC_MAX_AGE_MS + 1)
    getShowWithEpisodes.mockRejectedValue(new TvmazeError('network', 'hors ligne'))

    await expect(library.getShow(7)).resolves.toMatchObject({ show: { id: 7 } })
  })

  it('propage l’erreur quand rien n’est en cache', async () => {
    getShowWithEpisodes.mockRejectedValue(new TvmazeError('network', 'hors ligne'))
    await expect(setup().getShow(7)).rejects.toMatchObject({ kind: 'network' })
  })
})

describe('addToLibrary', () => {
  it('« Je commence » : série suivie, rien de vu', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })

    expect(await library.isInLibrary(7)).toBe(true)
    expect(await database.watched.count()).toBe(0)
  })

  it('« Je suis à jour » : marque les épisodes diffusés', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })

    const [item] = await library.loadLibrary()
    expect([...item!.watchedIds].sort()).toEqual([1, 2, 3])
  })

  it('« Choisir l’épisode » : marque les épisodes précédents', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'at-episode', episodeId: 3 })

    const [item] = await library.loadLibrary()
    expect([...item!.watchedIds].sort()).toEqual([1, 2])
  })
})

describe('progression', () => {
  it('marque et démarque un épisode', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })

    await library.setWatched(episodes[1]!, true)
    expect((await library.loadLibrary())[0]!.watchedIds.has(1)).toBe(true)

    await library.setWatched(episodes[1]!, false)
    expect((await library.loadLibrary())[0]!.watchedIds.size).toBe(0)
  })

  it('une resynchronisation ne touche pas à la progression', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })

    await library.syncShow(7)

    expect((await library.loadLibrary())[0]!.watchedIds.size).toBe(3)
  })
})

describe('removeFromLibrary', () => {
  it('supprime la série, sa progression et son cache', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })

    await library.removeFromLibrary(7)

    expect(await library.isInLibrary(7)).toBe(false)
    expect(await library.followedShowIds()).toEqual(new Set())
    expect(await database.watched.count()).toBe(0)
    expect(await database.episodes.count()).toBe(0)
    expect(await database.shows.count()).toBe(0)
  })
})

describe('refreshStaleShows', () => {
  it('ne resynchronise que les séries suivies au cache périmé', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    expect(await library.refreshStaleShows()).toBe(0)

    now = new Date(NOW.getTime() + SYNC_MAX_AGE_MS)
    expect(await library.refreshStaleShows()).toBe(1)
    expect(getShowWithEpisodes).toHaveBeenCalledTimes(2)
  })

  it('ignore les échecs et garde le cache', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })
    now = new Date(NOW.getTime() + SYNC_MAX_AGE_MS)
    getShowWithEpisodes.mockRejectedValue(new TvmazeError('network', 'hors ligne'))

    expect(await library.refreshStaleShows()).toBe(0)
    expect(await library.watchedIds(7)).toEqual(new Set([1, 2, 3]))
  })
})

describe('pruneUnfollowedShows', () => {
  it('supprime le cache des séries non suivies et garde les autres', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })

    getShowWithEpisodes.mockResolvedValue({
      show: makeShow({ id: 8 }),
      episodes: [makeEpisode({ id: 81, showId: 8 })],
    })
    await library.getShow(8)
    expect(await database.shows.count()).toBe(2)

    expect(await library.pruneUnfollowedShows()).toBe(1)
    expect(await database.shows.toCollection().primaryKeys()).toEqual([7])
    expect(await database.episodes.where('showId').equals(8).count()).toBe(0)
    expect(await library.watchedIds(7)).toEqual(new Set([1, 2, 3]))
  })
})

describe('followedShowIds', () => {
  it('liste les séries suivies', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    expect(await library.followedShowIds()).toEqual(new Set([7]))
  })
})

describe('compte : écritures', () => {
  it('chaque modification est enregistrée dans le compte, puis dans la copie locale', async () => {
    const library = setup()

    await library.addToLibrary(7, { kind: 'at-episode', episodeId: 3 })
    expect([...fakeRemote.shows.keys()]).toEqual([7])
    expect([...fakeRemote.watched.keys()].sort()).toEqual([1, 2])

    await library.setWatched(episodes[0]!, true)
    expect(fakeRemote.watched.has(3)).toBe(true)
    expect(await library.watchedIds(7)).toEqual(new Set([1, 2, 3]))

    await library.removeFromLibrary(7)
    expect(fakeRemote.shows.size).toBe(0)
    expect(fakeRemote.watched.size).toBe(0)
  })

  it('si le compte refuse (hors ligne), la copie locale n’est pas modifiée', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    fakeRemote.failWith(new Error('hors ligne'))

    await expect(library.setWatched(episodes[1]!, true)).rejects.toThrow('hors ligne')
    await expect(library.removeFromLibrary(7)).rejects.toThrow('hors ligne')

    expect(await library.watchedIds(7)).toEqual(new Set())
    expect(await library.isInLibrary(7)).toBe(true)
  })
})

describe('compte : synchronisation', () => {
  const USER = 'utilisateur-1'

  it('à la première connexion, importe la bibliothèque créée sur l’appareil', async () => {
    const library = setup()
    // Bibliothèque d'avant les comptes : présente localement, inconnue du compte.
    await database.library.put({
      showId: 7,
      addedAt: NOW.toISOString(),
      rating: null,
      favorite: false,
      stoppedAt: null,
    })
    await database.watched.put({ episodeId: 1, showId: 7, watchedAt: NOW.toISOString() })

    const result = await library.syncFromRemote(USER)

    expect(result.imported).toBe(1)
    expect([...fakeRemote.shows.keys()]).toEqual([7])
    expect([...fakeRemote.watched.keys()]).toEqual([1])
    expect(await library.accountOwner()).toBe(USER)
  })

  it('remplace la copie locale par les données du compte', async () => {
    const library = setup()
    await library.syncFromRemote(USER)
    fakeRemote.shows.set(7, {
      showId: 7,
      addedAt: NOW.toISOString(),
      rating: 4,
      favorite: true,
      stoppedAt: null,
    })
    fakeRemote.watched.set(2, { episodeId: 2, showId: 7, watchedAt: NOW.toISOString() })

    const result = await library.syncFromRemote(USER)

    expect(result.imported).toBe(0)
    const [item] = await library.loadLibrary()
    expect(item).toMatchObject({ rating: 4, favorite: true, stoppedAt: null })
    expect(item!.watchedIds).toEqual(new Set([2]))
    // Les infos TVmaze manquantes ont été récupérées.
    expect(getShowWithEpisodes).toHaveBeenCalledWith(7)
  })

  it('n’importe pas la copie locale d’un autre compte', async () => {
    const library = setup()
    fakeRemote.shows.set(7, {
      showId: 7,
      addedAt: NOW.toISOString(),
      rating: null,
      favorite: false,
      stoppedAt: null,
    })
    await library.syncFromRemote('autre-compte')
    fakeRemote.reset()

    const result = await library.syncFromRemote(USER)

    expect(result.imported).toBe(0)
    expect(fakeRemote.shows.size).toBe(0)
    expect(await library.loadLibrary()).toEqual([])
  })

  it('la déconnexion efface les données du compte mais garde le cache TVmaze', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'up-to-date' })
    await library.syncFromRemote(USER)

    await library.clearAccountData()

    expect(await database.library.count()).toBe(0)
    expect(await database.watched.count()).toBe(0)
    expect(await library.accountOwner()).toBeUndefined()
    expect(await database.shows.count()).toBe(1)
  })
})

describe('notes et coups de cœur', () => {
  it('enregistre la note et le coup de cœur dans le compte et la copie locale', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })

    await library.setRating(7, 4)
    await library.setFavorite(7, true)

    expect(fakeRemote.shows.get(7)).toMatchObject({ rating: 4, favorite: true, stoppedAt: null })
    expect(await library.entry(7)).toMatchObject({ rating: 4, favorite: true, stoppedAt: null })

    await library.setRating(7, null)
    expect(fakeRemote.shows.get(7)?.rating).toBeNull()
    expect((await library.loadLibrary())[0]).toMatchObject({
      rating: null,
      favorite: true,
      stoppedAt: null,
    })
  })

  it.each([0, 6, 2.3, 0.25])('refuse la note %s sans rien envoyer', async (rating) => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })

    await expect(library.setRating(7, rating)).rejects.toThrow(RangeError)
    expect(fakeRemote.shows.get(7)?.rating).toBeNull()
  })

  it('hors ligne, la note locale ne change pas', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    fakeRemote.failWith(new Error('hors ligne'))

    await expect(library.setRating(7, 5)).rejects.toThrow('hors ligne')
    expect((await library.entry(7))?.rating).toBeNull()
  })
})

describe('séries arrêtées', () => {
  it('arrête puis reprend une série en gardant sa progression et sa note', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    await library.setWatched(episodes[1]!, true)
    await library.setRating(7, 3.5)

    await library.setStopped(7, true)
    expect(fakeRemote.shows.get(7)?.stoppedAt).toBe(NOW.toISOString())
    const [stopped] = await library.loadLibrary()
    expect(stopped).toMatchObject({ stopped: true, stoppedAt: NOW.toISOString(), rating: 3.5 })
    expect(stopped!.watchedIds.size).toBe(1)

    await library.setStopped(7, false)
    expect(fakeRemote.shows.get(7)?.stoppedAt).toBeNull()
    expect((await library.loadLibrary())[0]).toMatchObject({ stopped: false, stoppedAt: null })
  })

  it('hors ligne, la série reste suivie', async () => {
    const library = setup()
    await library.addToLibrary(7, { kind: 'start' })
    fakeRemote.failWith(new Error('hors ligne'))

    await expect(library.setStopped(7, true)).rejects.toThrow('hors ligne')
    expect((await library.entry(7))?.stoppedAt).toBeNull()
  })
})
