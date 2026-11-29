import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { paths, showPath } from '../../app/paths'
import { library, type LibraryItem } from '../../data/library'
import { groupLibrary, type TrackedShowView } from '../../domain/library'
import { Badge } from '../../ui/Badge'
import { EmptyState } from '../../ui/EmptyState'
import { PageTitle } from '../../ui/PageTitle'
import { Poster } from '../../ui/Poster'
import { RatingBadge } from '../../ui/RatingControl'
import { Section } from '../../ui/Section'
import { useNow } from '../../ui/useNow'
import { SeriesCard, UpcomingCard } from './cards'

type View = TrackedShowView<LibraryItem>

export function LibraryPage() {
  // Requête « live » : l'écran se met à jour dès que la base change.
  const items = useLiveQuery(() => library.loadLibrary(), [])
  const now = useNow()

  // À l'ouverture : nettoie le cache des séries non suivies, puis met à jour
  // les séries dont les infos ont plus de 12 h (nouveaux épisodes…).
  useEffect(() => {
    void library.pruneUnfollowedShows().then(() => library.refreshStaleShows())
  }, [])

  if (items === undefined) {
    return (
      <>
        <PageTitle>Mes séries</PageTitle>
        <p role="status" className="text-small text-ink-muted">
          Chargement…
        </p>
      </>
    )
  }

  if (items.length === 0) {
    return (
      <>
        <PageTitle>Mes séries</PageTitle>
        <EmptyState>
          Ta bibliothèque est vide.{' '}
          <Link to={paths.search} className="text-brand underline">
            Ajoute une série
          </Link>{' '}
          pour commencer.
        </EmptyState>
      </>
    )
  }

  const { toWatch, upcoming, upToDate, completed } = groupLibrary(items, now)

  return (
    <>
      <PageTitle>Mes séries</PageTitle>

      <Section title="À regarder">
        {toWatch.length > 0 ? (
          <ul className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {toWatch.map((view) => (
              <li key={view.item.show.id}>
                <SeriesCard view={view} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>Rien à regarder pour l'instant : tu es à jour.</EmptyState>
        )}
      </Section>

      {upcoming.length > 0 && (
        <Section title="À venir">
          <ul className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((view) => (
              <li key={view.item.show.id}>
                <UpcomingCard view={view} now={now} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {upToDate.length > 0 && (
        <Section title="À jour">
          <CompactList views={upToDate} badge={<Badge tone="progress">À jour</Badge>} />
        </Section>
      )}

      {completed.length > 0 && (
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-h3 text-ink-muted">
            Terminées ({completed.length})
            <ChevronRight
              aria-hidden
              size={18}
              className="transition-transform group-open:rotate-90"
            />
          </summary>
          <div className="mt-3">
            <CompactList views={completed} />
          </div>
        </details>
      )}
    </>
  )
}

/** Liste compacte (« À jour », « Terminées ») : historique, peu d'informations. */
function CompactList({ views, badge }: { views: View[]; badge?: ReactNode }) {
  return (
    <ul className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
      {views.map(({ item }) => (
        <li key={item.show.id}>
          <Link
            to={showPath(item.show.id)}
            className="flex items-center gap-3 rounded-card bg-surface p-2 shadow-soft"
          >
            <Poster src={item.show.posterUrl} size="thumb" />
            <span className="min-w-0 flex-1 truncate text-body text-ink">{item.show.name}</span>
            <RatingBadge rating={item.rating} favorite={item.favorite} />
            {badge}
          </Link>
        </li>
      ))}
    </ul>
  )
}
