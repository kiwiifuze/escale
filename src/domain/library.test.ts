import { describe, expect, it } from 'vitest'
import { makeEpisode, makeShow } from '../test/factories'
import { groupLibrary, type TrackedShow } from './library'

const NOW = new Date('2026-06-15T12:00:00Z')

function tracked(
  id: number,
  name: string,
  status: 'running' | 'ended',
  airstamps: Array<string | null>,
  watched: number[],
): TrackedShow {
  return {
    show: makeShow({ id, name, status }),
    episodes: airstamps.map((airstamp, index) =>
      makeEpisode({ id: id * 100 + index + 1, showId: id, number: index + 1, airstamp }),
    ),
    watchedIds: new Set(watched.map((number) => id * 100 + number)),
  }
}

// Nouvel épisode sorti hier, un autre à venir.
const fresh = tracked(1, 'Fresh', 'running', ['2026-06-14T20:00:00Z', '2026-06-21T20:00:00Z'], [])
// Retard sur un vieil épisode.
const behind = tracked(2, 'Behind', 'running', ['2026-01-01T20:00:00Z'], [])
// À jour, prochaine sortie connue.
const waiting = tracked(
  3,
  'Waiting',
  'running',
  ['2026-01-01T20:00:00Z', '2026-06-16T20:00:00Z'],
  [1],
)
// À jour, pas de date connue.
const idle = tracked(4, 'Idle', 'running', ['2026-01-01T20:00:00Z', null], [1])
// Terminée.
const done = tracked(5, 'Done', 'ended', ['2025-01-01T20:00:00Z'], [1])

const names = (views: Array<{ item: TrackedShow }>) => views.map((view) => view.item.show.name)

describe('groupLibrary', () => {
  const sections = groupLibrary([done, idle, waiting, behind, fresh], NOW)

  it('« À regarder » : nouveaux épisodes en premier', () => {
    expect(names(sections.toWatch)).toEqual(['Fresh', 'Behind'])
  })

  it('« À venir » : par date de sortie, y compris les séries à regarder', () => {
    expect(names(sections.upcoming)).toEqual(['Waiting', 'Fresh'])
  })

  it('« À jour » : seulement les séries sans prochaine sortie connue', () => {
    expect(names(sections.upToDate)).toEqual(['Idle'])
  })

  it('« Terminées » : séries finies et entièrement vues', () => {
    expect(names(sections.completed)).toEqual(['Done'])
  })

  it('bibliothèque vide', () => {
    expect(groupLibrary([], NOW)).toEqual({
      toWatch: [],
      upcoming: [],
      upToDate: [],
      completed: [],
      stopped: [],
    })
  })
})

describe('groupLibrary : séries arrêtées', () => {
  it('une série arrêtée quitte toutes les sections pour « Arrêtées », quel que soit son état', () => {
    const stoppedFresh = { ...fresh, stopped: true }
    const stoppedDone = { ...done, stopped: true }
    const sections = groupLibrary([stoppedFresh, behind, stoppedDone, waiting], NOW)

    expect(names(sections.toWatch)).toEqual(['Behind'])
    expect(names(sections.upcoming)).toEqual(['Waiting'])
    expect(names(sections.completed)).toEqual([])
    expect(names(sections.stopped)).toEqual(['Done', 'Fresh'])
  })
})
