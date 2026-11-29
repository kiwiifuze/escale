/**
 * Calendrier des sorties (spécification produit §9) : « Quand sort le prochain épisode de mes séries ? »
 * Présentation chronologique, regroupée par jour dans le fuseau de l'appareil.
 */
import { dayKey, dayLabel, type DateOptions } from './dates'
import { isAired } from './progress'
import type { TrackedShow } from './library'
import type { Episode, Show } from './types'

/** Horizon du calendrier : au-delà, les dates annoncées sont trop incertaines pour être utiles. */
export const CALENDAR_HORIZON_DAYS = 60

export interface CalendarEvent {
  show: Show
  episode: Episode & { airstamp: string }
  /** Déjà sorti (épisode du jour dont l'heure est passée). */
  available: boolean
}

export interface CalendarDay {
  key: string
  label: string
  events: CalendarEvent[]
}

export function buildCalendar(
  items: readonly TrackedShow[],
  now: Date,
  options: DateOptions & { horizonDays?: number } = {},
): CalendarDay[] {
  const today = dayKey(now, options)
  const horizon = now.getTime() + (options.horizonDays ?? CALENDAR_HORIZON_DAYS) * 86_400_000

  // Les séries arrêtées n'apparaissent plus dans le calendrier.
  const followed = items.filter((item) => !item.stopped)
  const events: CalendarEvent[] = followed.flatMap(({ show, episodes }) =>
    episodes.flatMap((episode) => {
      if (episode.airstamp === null) return []
      const date = new Date(episode.airstamp)
      // Depuis le début d'aujourd'hui (les sorties du jour restent visibles) jusqu'à l'horizon.
      if (dayKey(date, options) < today || date.getTime() > horizon) return []
      return [
        {
          show,
          episode: { ...episode, airstamp: episode.airstamp },
          available: isAired(episode, now),
        },
      ]
    }),
  )

  events.sort(
    (a, b) =>
      Date.parse(a.episode.airstamp) - Date.parse(b.episode.airstamp) ||
      a.show.name.localeCompare(b.show.name, 'fr') ||
      a.episode.number - b.episode.number,
  )

  const days = new Map<string, CalendarDay>()
  for (const event of events) {
    const date = new Date(event.episode.airstamp)
    const key = dayKey(date, options)
    let day = days.get(key)
    if (!day) {
      day = { key, label: dayLabel(date, now, options), events: [] }
      days.set(key, day)
    }
    day.events.push(event)
  }
  return [...days.values()]
}
