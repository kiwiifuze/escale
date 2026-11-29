import { describe, expect, it } from 'vitest'
import { airLabel, dayKey, dayLabel, daysFromToday, timeLabel } from './dates'

const paris = { timeZone: 'Europe/Paris' }
// Lundi 15 juin 2026, 12:00 à Paris (UTC+2 en été).
const NOW = new Date('2026-06-15T10:00:00Z')

describe('dayKey et daysFromToday', () => {
  it('raisonne en jours calendaires du fuseau, pas en tranches de 24 h', () => {
    // 23:30 à Paris le 15, mais 21:30 UTC : même jour à Paris.
    expect(dayKey(new Date('2026-06-15T21:30:00Z'), paris)).toBe('2026-06-15')
    // 00:30 à Paris le 16 (22:30 UTC le 15) : demain à Paris, aujourd'hui en UTC.
    const lateEvening = new Date('2026-06-15T22:30:00Z')
    expect(daysFromToday(lateEvening, NOW, paris)).toBe(1)
    expect(daysFromToday(lateEvening, NOW, { timeZone: 'UTC' })).toBe(0)
  })
})

describe('dayLabel', () => {
  it.each([
    ['2026-06-15T19:00:00Z', "Aujourd'hui"],
    ['2026-06-16T19:00:00Z', 'Demain'],
    ['2026-06-14T19:00:00Z', 'Hier'],
    ['2026-06-21T19:00:00Z', 'Dimanche'],
    ['2026-06-22T19:00:00Z', '22 juin'],
    ['2027-01-05T19:00:00Z', '5 janv. 2027'],
  ])('%s → %s', (iso, expected) => {
    expect(dayLabel(new Date(iso), NOW, paris)).toBe(expected)
  })
})

describe('timeLabel et airLabel', () => {
  it("affiche l'heure locale", () => {
    expect(timeLabel(new Date('2026-06-21T19:00:00Z'), paris)).toBe('21:00')
  })

  it('combine jour et heure', () => {
    expect(airLabel('2026-06-21T19:00:00Z', NOW, paris)).toBe('Dimanche · 21:00')
  })
})
