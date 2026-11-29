import { describe, expect, it } from 'vitest'
import { makeEpisode, makeShow } from '../test/factories'
import {
  computeStats,
  formatDuration,
  profileRows,
  releaseTime,
  type RatedTrackedShow,
} from './profile'

const NOW = new Date('2026-06-15T12:00:00Z')
const PAST = '2026-01-01T20:00:00Z'

function tracked(
  id: number,
  name: string,
  options: {
    status?: 'running' | 'ended'
    runtimes?: Array<number | null>
    watched?: number[]
    rating?: number | null
    favorite?: boolean
  } = {},
): RatedTrackedShow {
  const runtimes = options.runtimes ?? [30, 30]
  return {
    show: makeShow({ id, name, status: options.status ?? 'running' }),
    episodes: runtimes.map((runtime, index) =>
      makeEpisode({
        id: id * 100 + index + 1,
        showId: id,
        number: index + 1,
        runtime,
        airstamp: PAST,
      }),
    ),
    watchedIds: new Set((options.watched ?? []).map((number) => id * 100 + number)),
    rating: options.rating ?? null,
    favorite: options.favorite ?? false,
  }
}

// Terminée (2 épisodes de 50 min vus), coup de cœur notée 5.
const dark = tracked(1, 'Dark', {
  status: 'ended',
  runtimes: [50, 50],
  watched: [1, 2],
  rating: 5,
  favorite: true,
})
// En cours (1 épisode de 30 min vu sur 2), notée 3.
const bear = tracked(2, 'The Bear', { watched: [1], rating: 3 })
// Pas commencée, durée inconnue.
const arcane = tracked(3, 'Arcane', { runtimes: [null, 40] })

describe('computeStats', () => {
  it('compte séries, épisodes vus, temps, terminées, coups de cœur et note moyenne', () => {
    expect(computeStats([dark, bear, arcane], NOW)).toEqual({
      followedCount: 3,
      watchedEpisodes: 3,
      watchTimeMinutes: 130,
      completedCount: 1,
      favoritesCount: 1,
      ratedCount: 2,
      averageRating: 4,
    })
  })

  it('ignore les épisodes vus sans durée connue dans le temps total', () => {
    const unknown = tracked(4, 'Inconnue', { runtimes: [null], watched: [1] })
    expect(computeStats([unknown], NOW)).toMatchObject({ watchedEpisodes: 1, watchTimeMinutes: 0 })
  })

  it('une série arrêtée n’est pas comptée comme terminée, mais ses épisodes vus comptent', () => {
    const stopped = { ...dark, stopped: true }
    expect(computeStats([stopped], NOW)).toMatchObject({ completedCount: 0, watchedEpisodes: 2 })
  })

  it('profil vide : aucune note moyenne', () => {
    expect(computeStats([], NOW)).toMatchObject({ followedCount: 0, averageRating: null })
  })
})

describe('profileRows', () => {
  const items = [dark, bear, arcane]
  const names = (filter: Parameters<typeof profileRows>[1]) =>
    profileRows(items, filter, NOW).map((row) => row.item.show.name)

  it('toutes les séries, par ordre alphabétique', () => {
    expect(names('all')).toEqual(['Arcane', 'Dark', 'The Bear'])
  })

  it('en cours : tout ce qui n’est pas terminé', () => {
    expect(names('in-progress')).toEqual(['Arcane', 'The Bear'])
  })

  it('terminées et coups de cœur', () => {
    expect(names('completed')).toEqual(['Dark'])
    expect(names('favorites')).toEqual(['Dark'])
  })

  it('fournit la progression de chaque série', () => {
    const [row] = profileRows([bear], 'all', NOW)
    expect(row?.progress).toMatchObject({ watchedAiredCount: 1, airedCount: 2 })
  })
})

describe('profileRows : tri', () => {
  /** Série dont le premier épisode est sorti à `premiere` (ou sans épisode daté). */
  function released(
    id: number,
    name: string,
    premiere: string | null,
    options: { year?: number | null; rating?: number | null } = {},
  ): RatedTrackedShow {
    return {
      show: makeShow({ id, name, year: options.year ?? null }),
      episodes: [
        makeEpisode({ id: id * 100 + 2, showId: id, number: 2, airstamp: '2026-05-01T20:00:00Z' }),
        makeEpisode({ id: id * 100 + 1, showId: id, number: 1, airstamp: premiere }),
      ],
      watchedIds: new Set(),
      rating: options.rating ?? null,
      favorite: false,
    }
  }

  const old = released(1, 'Ancienne', '2013-06-01T20:00:00Z', { rating: 3 })
  const recent = released(2, 'Récente', '2025-09-01T20:00:00Z', { rating: 4.5 })
  const undated = { ...released(3, 'Sans date', null), episodes: [] }
  const yearOnly = {
    ...released(4, 'Année seule', null, { year: 2019, rating: 4.5 }),
    episodes: [],
  }
  const items = [old, undated, recent, yearOnly]
  const names = (sort: Parameters<typeof profileRows>[3]) =>
    profileRows(items, 'all', NOW, sort).map((row) => row.item.show.name)

  it('par nom (par défaut)', () => {
    expect(names(undefined)).toEqual(['Ancienne', 'Année seule', 'Récente', 'Sans date'])
  })

  it('par date de sortie : premier épisode diffusé, sinon année ; plus récentes d’abord', () => {
    expect(names('release')).toEqual(['Récente', 'Année seule', 'Ancienne', 'Sans date'])
  })

  it('par note : meilleures d’abord, égalités par nom, non notées à la fin', () => {
    expect(names('rating')).toEqual(['Année seule', 'Récente', 'Ancienne', 'Sans date'])
  })

  it('date de sortie : le plus ancien épisode daté, pas le premier de la liste', () => {
    expect(releaseTime(old)).toBe(Date.parse('2013-06-01T20:00:00Z'))
    expect(releaseTime(undated)).toBeNull()
    expect(releaseTime(yearOnly)).toBe(Date.UTC(2019, 0, 1))
  })
})

describe('formatDuration', () => {
  it.each([
    [0, '0 min'],
    [45, '45 min'],
    [60, '1 h'],
    [750, '12 h 30'],
    [65, '1 h 05'],
    [1440, '1 j'],
    [4560, '3 j 4 h'],
  ])('%i min → %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected)
  })
})

describe('profileRows : séries arrêtées', () => {
  it('ont leur filtre et sortent de « En cours » et « Terminées »', () => {
    const stoppedBear = { ...bear, stopped: true }
    const stoppedDark = { ...dark, stopped: true }
    const items = [stoppedDark, stoppedBear, arcane]
    const names = (filter: Parameters<typeof profileRows>[1]) =>
      profileRows(items, filter, NOW).map((row) => row.item.show.name)

    expect(names('stopped')).toEqual(['Dark', 'The Bear'])
    expect(names('in-progress')).toEqual(['Arcane'])
    expect(names('completed')).toEqual([])
    expect(names('all')).toEqual(['Arcane', 'Dark', 'The Bear'])
    expect(names('favorites')).toEqual(['Dark'])
  })
})
