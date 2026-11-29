/**
 * Dates de sortie relatives (« Aujourd'hui », « Demain », « Dimanche »…), dans le fuseau de l'appareil.
 * Le fuseau est paramétrable pour rendre les fonctions testables.
 */

export interface DateOptions {
  timeZone?: string
}

/** Clé de jour « AAAA-MM-JJ » dans le fuseau donné. */
export function dayKey(date: Date, { timeZone }: DateOptions = {}): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** Nombre de jours calendaires entre `now` et `date` (0 = aujourd'hui, 1 = demain…). */
export function daysFromToday(date: Date, now: Date, options: DateOptions = {}): number {
  const toUtc = (key: string) => {
    const [year, month, day] = key.split('-').map(Number)
    return Date.UTC(year!, month! - 1, day!)
  }
  return Math.round((toUtc(dayKey(date, options)) - toUtc(dayKey(now, options))) / 86_400_000)
}

/** Libellé du jour : « Aujourd'hui », « Demain », « Dimanche », ou « 12 déc. » au-delà d'une semaine. */
export function dayLabel(date: Date, now: Date, options: DateOptions = {}): string {
  const days = daysFromToday(date, now, options)
  if (days === 0) return "Aujourd'hui"
  if (days === 1) return 'Demain'
  if (days === -1) return 'Hier'
  if (days > 1 && days < 7) {
    return capitalize(
      new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: options.timeZone }).format(
        date,
      ),
    )
  }

  const sameYear = dayKey(date, options).slice(0, 4) === dayKey(now, options).slice(0, 4)
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
    timeZone: options.timeZone,
  }).format(date)
}

/** Heure locale « 21:00 ». */
export function timeLabel(date: Date, { timeZone }: DateOptions = {}): string {
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone }).format(
    date,
  )
}

/** Libellé complet d'une sortie : « Dimanche · 21:00 ». */
export function airLabel(airstamp: string, now: Date, options: DateOptions = {}): string {
  const date = new Date(airstamp)
  return `${dayLabel(date, now, options)} · ${timeLabel(date, options)}`
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
