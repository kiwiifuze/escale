import { describe, expect, it } from 'vitest'
import { makeEpisode } from '../test/factories'
import {
  computeProgress,
  defaultSeason,
  episodeCode,
  initialWatchedIds,
  isAired,
  needsStartingPoint,
  sortEpisodes,
  unwatchedBefore,
  watchedAfter,
} from './progress'

const NOW = new Date('2026-06-15T12:00:00Z')

// Saison 1 entièrement diffusée, saison 2 : un épisode sorti hier, un à venir, un sans date.
const episodes = [
  makeEpisode({ id: 1, season: 1, number: 1, airstamp: '2026-01-01T20:00:00Z' }),
  makeEpisode({ id: 2, season: 1, number: 2, airstamp: '2026-01-08T20:00:00Z' }),
  makeEpisode({ id: 3, season: 2, number: 1, airstamp: '2026-06-14T20:00:00Z' }),
  makeEpisode({ id: 4, season: 2, number: 2, airstamp: '2026-06-21T20:00:00Z' }),
  makeEpisode({ id: 5, season: 2, number: 3, airstamp: null }),
]

describe('sortEpisodes', () => {
  it('trie par saison puis numéro sans muter le tableau', () => {
    const shuffled = [episodes[3]!, episodes[0]!, episodes[2]!, episodes[1]!]
    expect(sortEpisodes(shuffled).map((episode) => episode.id)).toEqual([1, 2, 3, 4])
    expect(shuffled[0]!.id).toBe(4)
  })
})

describe('isAired', () => {
  it('est vrai pour une date passée ou égale à maintenant', () => {
    expect(isAired(makeEpisode({ id: 1, airstamp: NOW.toISOString() }), NOW)).toBe(true)
    expect(isAired(episodes[0]!, NOW)).toBe(true)
  })

  it('est faux pour une date future ou inconnue', () => {
    expect(isAired(episodes[3]!, NOW)).toBe(false)
    expect(isAired(episodes[4]!, NOW)).toBe(false)
  })
})

describe('computeProgress', () => {
  it('série commencée : prochain épisode, ratio et nouvel épisode', () => {
    const progress = computeProgress({ status: 'running' }, episodes, new Set([1, 2]), NOW)

    expect(progress.airedCount).toBe(3)
    expect(progress.watchedAiredCount).toBe(2)
    expect(progress.ratio).toBeCloseTo(2 / 3)
    expect(progress.nextToWatch?.id).toBe(3)
    expect(progress.nextUpcoming?.id).toBe(4)
    expect(progress.status).toBe('to-watch')
    expect(progress.hasNewEpisode).toBe(true)
  })

  it("le prochain épisode suit l'ordre, pas l'ordre de visionnage", () => {
    const progress = computeProgress({ status: 'running' }, episodes, new Set([2, 3]), NOW)
    expect(progress.nextToWatch?.id).toBe(1)
    expect(progress.hasNewEpisode).toBe(false)
  })

  it('série à jour : tous les épisodes diffusés sont vus, la série continue', () => {
    const progress = computeProgress({ status: 'running' }, episodes, new Set([1, 2, 3]), NOW)
    expect(progress.status).toBe('up-to-date')
    expect(progress.ratio).toBe(1)
    expect(progress.nextToWatch).toBeNull()
  })

  it('série terminée : diffusion finie et tout vu', () => {
    const aired = episodes.slice(0, 3)
    const progress = computeProgress({ status: 'ended' }, aired, new Set([1, 2, 3]), NOW)
    expect(progress.status).toBe('completed')
  })

  it('une série finie mais pas entièrement vue reste à regarder', () => {
    const progress = computeProgress({ status: 'ended' }, episodes.slice(0, 3), new Set([1]), NOW)
    expect(progress.status).toBe('to-watch')
  })

  it('série sans épisode diffusé : ratio nul, statut à jour', () => {
    const future = [episodes[3]!]
    const progress = computeProgress({ status: 'upcoming' }, future, new Set(), NOW)
    expect(progress.ratio).toBe(0)
    expect(progress.status).toBe('up-to-date')
    expect(progress.nextUpcoming?.id).toBe(4)
  })

  it('ignore les épisodes vus qui ne sont pas encore diffusés dans le ratio', () => {
    const progress = computeProgress({ status: 'running' }, episodes, new Set([1, 2, 3, 4]), NOW)
    expect(progress.watchedAiredCount).toBe(3)
    expect(progress.ratio).toBe(1)
  })
})

describe('needsStartingPoint', () => {
  it('pose la question dès qu’un épisode est sorti', () => {
    expect(needsStartingPoint(episodes, NOW)).toBe(true)
  })

  it('ne la pose pas pour une série pas encore diffusée', () => {
    expect(needsStartingPoint([episodes[3]!, episodes[4]!], NOW)).toBe(false)
    expect(needsStartingPoint([], NOW)).toBe(false)
  })
})

describe('initialWatchedIds', () => {
  it('« Je commence » : rien n’est vu', () => {
    expect(initialWatchedIds(episodes, { kind: 'start' }, NOW)).toEqual([])
  })

  it('« Je suis à jour » : tous les épisodes diffusés sont vus', () => {
    expect(initialWatchedIds(episodes, { kind: 'up-to-date' }, NOW)).toEqual([1, 2, 3])
  })

  it('« Choisir l’épisode » : tous les épisodes avant le choix sont vus', () => {
    expect(initialWatchedIds(episodes, { kind: 'at-episode', episodeId: 3 }, NOW)).toEqual([1, 2])
    expect(initialWatchedIds(episodes, { kind: 'at-episode', episodeId: 1 }, NOW)).toEqual([])
  })

  it('refuse un épisode qui n’appartient pas à la série', () => {
    expect(() => initialWatchedIds(episodes, { kind: 'at-episode', episodeId: 99 }, NOW)).toThrow(
      /introuvable/,
    )
  })
})

describe('episodeCode', () => {
  it('formate sur deux chiffres', () => {
    expect(episodeCode({ season: 4, number: 5 })).toBe('S04E05')
    expect(episodeCode({ season: 12, number: 110 })).toBe('S12E110')
  })
})

describe('defaultSeason', () => {
  it('saison du prochain épisode à regarder, sinon de la prochaine sortie, sinon la dernière', () => {
    const watchedS1 = computeProgress({ status: 'running' }, episodes, new Set([1, 2]), NOW)
    expect(defaultSeason(episodes, watchedS1)).toBe(2)

    const finished = episodes.slice(0, 3)
    const completed = computeProgress({ status: 'ended' }, finished, new Set([1, 2, 3]), NOW)
    expect(completed.nextToWatch).toBeNull()
    expect(defaultSeason(finished, completed)).toBe(2)

    expect(defaultSeason([], completed)).toBeUndefined()
  })
})

describe('unwatchedBefore et watchedAfter', () => {
  it('épisodes précédents sortis et non vus, toutes saisons confondues', () => {
    // Cible : S02E02 (id 4, pas encore sorti) ; S01E02 est déjà vu.
    expect(unwatchedBefore(episodes, 4, new Set([2]), NOW).map((episode) => episode.id)).toEqual([
      1, 3,
    ])
    expect(unwatchedBefore(episodes, 1, new Set(), NOW)).toEqual([])
    expect(unwatchedBefore(episodes, 99, new Set(), NOW)).toEqual([])
  })

  it('épisodes suivants marqués comme vus', () => {
    expect(watchedAfter(episodes, 1, new Set([1, 3, 5])).map((episode) => episode.id)).toEqual([
      3, 5,
    ])
    expect(watchedAfter(episodes, 5, new Set([1, 2])).map((episode) => episode.id)).toEqual([])
  })
})
