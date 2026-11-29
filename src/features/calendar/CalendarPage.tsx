import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { showPath } from '../../app/paths'
import { library } from '../../data/library'
import { buildCalendar, CALENDAR_HORIZON_DAYS, type CalendarEvent } from '../../domain/calendar'
import { timeLabel } from '../../domain/dates'
import { episodeCode } from '../../domain/progress'
import { Badge } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { PageTitle } from '../../ui/PageTitle'
import { Poster } from '../../ui/Poster'
import { Section } from '../../ui/Section'
import { useNow } from '../../ui/useNow'

export function CalendarPage() {
  const items = useLiveQuery(() => library.loadLibrary(), [])
  const now = useNow()

  if (items === undefined) {
    return (
      <>
        <PageTitle>Calendrier</PageTitle>
        <p role="status" className="text-small text-ink-muted">
          Chargement…
        </p>
      </>
    )
  }

  const days = buildCalendar(items, now)

  return (
    // Sur grand écran, une colonne de lecture : la chronologie se lit de haut en bas.
    <div className="lg:max-w-3xl">
      <PageTitle>Calendrier</PageTitle>

      {days.length === 0 ? (
        <EmptyState>
          {items.length === 0
            ? 'Ajoute des séries pour voir leurs prochaines sorties ici.'
            : `Aucune sortie annoncée pour tes séries dans les ${CALENDAR_HORIZON_DAYS} prochains jours.`}
        </EmptyState>
      ) : (
        days.map((day) => (
          <Section key={day.key} title={day.label}>
            <ul className="divide-y divide-border rounded-card bg-surface shadow-soft">
              {day.events.map((event) => (
                <li key={event.episode.id}>
                  <EventRow event={event} />
                </li>
              ))}
            </ul>
          </Section>
        ))
      )}
    </div>
  )
}

/** Ligne compacte : série, épisode, heure ou disponibilité (UX §8, densité §11). */
function EventRow({ event: { show, episode, available } }: { event: CalendarEvent }) {
  return (
    <Link to={showPath(show.id)} className="flex items-center gap-3 p-2">
      <Poster src={show.posterUrl} size="thumb" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold text-ink">{show.name}</p>
        <p className="truncate text-small text-ink-muted">
          {episodeCode(episode)} — {episode.name}
        </p>
      </div>
      {available ? (
        <Badge tone="progress">Disponible</Badge>
      ) : (
        <Badge tone="info">
          <time dateTime={episode.airstamp}>{timeLabel(new Date(episode.airstamp))}</time>
        </Badge>
      )}
    </Link>
  )
}
