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

  const { toWatch, upcoming, upToDate, completed, stopped } = groupLibrary(items, now)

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
        <Collapsible title="Terminées" count={completed.length}>
          <CompactList views={completed} />
        </Collapsible>
      )}

      {stopped.length > 0 && (
        <Collapsible title="Arrêtées" count={stopped.length}>
          <CompactList
            views={stopped}
            detail={({ progress }) =>
              `${progress.watchedAiredCount} / ${progress.airedCount} épisodes vus`
            }
          />
        </Collapsible>
      )}
    </>
  )
}

/** Section repliée par défaut (« Terminées », « Arrêtées ») : historique, consulté rarement. */
function Collapsible({
  title,
  count,
  children,
}: {
  title: string
  count: number
  children: ReactNode
}) {
  return (
    <details className="group mb-6">
      <summary className="flex cursor-pointer list-none items-center gap-1 text-h3 text-ink-muted">
        {title} ({count})
        <ChevronRight aria-hidden size={18} className="transition-transform group-open:rotate-90" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}

/** Liste compacte (« À jour », « Terminées », « Arrêtées ») : historique, peu d'informations. */
function CompactList({
  views,
  badge,
  detail,
}: {
  views: View[]
  badge?: ReactNode
  detail?: (view: View) => string
}) {
  return (
    <ul className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
      {views.map((view) => {
        const { item } = view
        return (
          <li key={item.show.id}>
            <Link
              to={showPath(item.show.id)}
              className="flex items-center gap-3 rounded-card bg-surface p-2 shadow-soft"
            >
              <Poster src={item.show.posterUrl} size="thumb" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body text-ink">{item.show.name}</span>
                {detail && <span className="text-caption text-ink-muted">{detail(view)}</span>}
              </span>
              <RatingBadge rating={item.rating} favorite={item.favorite} />
              {badge}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
