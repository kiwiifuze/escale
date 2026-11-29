import { describe, expect, it } from 'vitest'
import { makeEpisode, makeShow } from '../test/factories'
import { computeStats, formatDuration, profileRows, type RatedTrackedShow } from './profile'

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
