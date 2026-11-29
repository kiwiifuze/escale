import { describe, expect, it } from 'vitest'
import { makeEpisode, makeShow } from '../test/factories'
import { buildCalendar } from './calendar'
import type { TrackedShow } from './library'

const paris = { timeZone: 'Europe/Paris' }
// Lundi 15 juin 2026, 12:00 à Paris.
const NOW = new Date('2026-06-15T10:00:00Z')

function tracked(id: number, name: string, airstamps: Array<string | null>): TrackedShow {
  return {
    show: makeShow({ id, name }),
    episodes: airstamps.map((airstamp, index) =>
      makeEpisode({ id: id * 100 + index + 1, showId: id, number: index + 1, airstamp }),
    ),
    watchedIds: new Set(),
  }
}

const bear = tracked(1, 'The Bear', [
  '2026-06-14T19:00:00Z', // hier : exclu
  '2026-06-15T06:00:00Z', // ce matin : disponible
  '2026-06-21T19:00:00Z', // dimanche
])
const witcher = tracked(2, 'The Witcher', [
  '2026-06-15T19:00:00Z', // ce soir
  '2026-06-16T19:00:00Z', // demain
  null, // sans date : exclu
  '2026-09-30T19:00:00Z', // au-delà de l'horizon : exclu
])

describe('buildCalendar', () => {
  const days = buildCalendar([witcher, bear], NOW, paris)

  it('regroupe par jour, dans l’ordre chronologique', () => {
    expect(days.map((day) => day.label)).toEqual(["Aujourd'hui", 'Demain', 'Dimanche'])
  })

  it('trie les sorties du jour par heure et signale celles déjà disponibles', () => {
    const today = days[0]!.events
    expect(today.map((event) => [event.show.name, event.available])).toEqual([
      ['The Bear', true],
      ['The Witcher', false],
    ])
  })

  it('exclut le passé, les épisodes sans date et ceux au-delà de l’horizon', () => {
    const ids = days.flatMap((day) => day.events.map((event) => event.episode.id))
    expect(ids).toEqual([102, 201, 202, 103])
  })

  it('renvoie une liste vide sans sortie à venir', () => {
    expect(buildCalendar([], NOW, paris)).toEqual([])
  })
})

describe('buildCalendar : séries arrêtées', () => {
  it('n’affiche pas les sorties des séries arrêtées', () => {
    const days = buildCalendar([{ ...witcher, stopped: true }, bear], NOW, paris)
    const names = days.flatMap((day) => day.events.map((event) => event.show.name))
    expect(names).not.toContain('The Witcher')
    expect(names).toContain('The Bear')
  })
})
