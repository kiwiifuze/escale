/**
 * Profil : compte, statistiques personnelles et toutes les séries suivies
 * (progression, note, coup de cœur), filtrables.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { Star } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth, useCurrentUser } from '../../app/auth-context'
import { paths, showPath } from '../../app/paths'
import { library, type LibraryItem } from '../../data/library'
import {
  computeStats,
  formatDuration,
  profileRows,
  type ProfileFilter,
  type ProfileSort,
  type ProfileRow,
} from '../../domain/profile'
import { Badge } from '../../ui/Badge'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { episodeLabel } from '../../ui/labels'
import { PageTitle } from '../../ui/PageTitle'
import { Poster } from '../../ui/Poster'
import { ProgressBar } from '../../ui/ProgressBar'
import { RatingBadge } from '../../ui/RatingControl'
import { Section } from '../../ui/Section'
import { useNow } from '../../ui/useNow'

const filters: Array<{ value: ProfileFilter; label: string; empty: string }> = [
  { value: 'all', label: 'Toutes', empty: 'Aucune série suivie pour l’instant.' },
  { value: 'in-progress', label: 'En cours', empty: 'Aucune série en cours.' },
  { value: 'completed', label: 'Terminées', empty: 'Aucune série terminée pour l’instant.' },
  { value: 'favorites', label: 'Coups de cœur', empty: 'Aucun coup de cœur pour l’instant.' },
]

const sorts: Array<{ value: ProfileSort; label: string }> = [
  { value: 'name', label: 'Nom' },
  { value: 'release', label: 'Date de sortie' },
  { value: 'rating', label: 'Note' },
]

export function ProfilePage() {
  const items = useLiveQuery(() => library.loadLibrary(), [])
  const now = useNow()
  const [filter, setFilter] = useState<ProfileFilter>('all')
  const [sort, setSort] = useState<ProfileSort>('name')

  return (
    <>
      <PageTitle>Profil</PageTitle>
      <AccountCard />

      {items === undefined ? (
        <p role="status" className="text-small text-ink-muted">
          Chargement…
        </p>
      ) : (
        <>
          <Stats items={items} now={now} />

          <Section title="Mes séries">
            <div role="group" aria-label="Filtrer mes séries" className="mb-4 flex flex-wrap gap-2">
              {filters.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`h-9 rounded-pill px-4 text-button ${
                    filter === value
                      ? 'bg-brand text-surface'
                      : 'bg-surface text-ink-muted shadow-soft'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="mb-4 flex items-center gap-2 text-small text-ink-muted">
              Trier par
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as ProfileSort)}
                className="h-9 rounded-input border border-border bg-surface-raised px-2 text-small text-ink"
              >
                {sorts.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <ShowList
              rows={profileRows(items, filter, now, sort)}
              emptyMessage={filters.find(({ value }) => value === filter)!.empty}
              libraryEmpty={items.length === 0}
            />
          </Section>
        </>
      )}

      <SignOutButton />
    </>
  )
}

function AccountCard() {
  const user = useCurrentUser()
  return (
    <section aria-label="Compte" className="mb-6 rounded-card bg-surface p-4 shadow-soft">
      <p className="text-caption text-ink-muted">Connecté en tant que</p>
      <p className="truncate text-body-lg text-ink">{user.email}</p>
    </section>
  )
}

/** Tuiles de statistiques (« carnet personnel », pas un tableau de bord chargé). */
function Stats({ items, now }: { items: LibraryItem[]; now: Date }) {
  const stats = computeStats(items, now)
  const tiles = [
    { label: 'Séries suivies', value: String(stats.followedCount) },
    { label: 'Épisodes vus', value: String(stats.watchedEpisodes) },
    { label: 'Temps de visionnage', value: formatDuration(stats.watchTimeMinutes) },
    { label: 'Coups de cœur', value: String(stats.favoritesCount) },
  ]

  return (
    <section aria-label="Statistiques" className="mb-8">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value }) => (
          <div key={label} className="rounded-card bg-surface p-4 shadow-soft">
            <dt className="text-caption text-ink-muted">{label}</dt>
            <dd className="text-h2 text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {stats.averageRating !== null && (
        <p className="mt-3 flex items-center gap-1 text-small text-ink-muted">
          <Star aria-hidden size={14} className="fill-brand text-brand" />
          Note moyenne {stats.averageRating.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} /
          5 sur {stats.ratedCount} {stats.ratedCount === 1 ? 'série notée' : 'séries notées'}
        </p>
      )}
    </section>
  )
}

function ShowList({
  rows,
  emptyMessage,
  libraryEmpty,
}: {
  rows: ProfileRow<LibraryItem>[]
  emptyMessage: string
  libraryEmpty: boolean
}) {
  if (rows.length === 0) {
    return (
      <EmptyState>
        {emptyMessage}{' '}
        {libraryEmpty && (
          <Link to={paths.search} className="text-brand underline">
            Ajoute une série
          </Link>
        )}
      </EmptyState>
    )
  }

  return (
    <ul aria-label="Séries" className="grid gap-2 lg:grid-cols-2">
      {rows.map(({ item, progress }) => (
        <li key={item.show.id}>
          <Link
            to={showPath(item.show.id)}
            aria-label={item.show.name}
            className="flex items-center gap-3 rounded-card bg-surface p-3 shadow-soft"
          >
            <Poster src={item.show.posterUrl} size="thumb" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-body font-semibold text-ink">
                  {item.show.name}
                </span>
                <RatingBadge rating={item.rating} favorite={item.favorite} />
              </div>
              <p className="flex items-center gap-2 text-caption text-ink-muted">
                {progress.status === 'completed' ? (
                  <Badge tone="progress">Terminée</Badge>
                ) : progress.nextToWatch ? (
                  <span className="truncate">{episodeLabel(progress.nextToWatch)}</span>
                ) : (
                  <Badge tone="progress">À jour</Badge>
                )}
                <span className="ml-auto shrink-0">
                  {progress.watchedAiredCount} / {progress.airedCount}
                </span>
              </p>
              <ProgressBar
                ratio={progress.ratio}
                label={`${progress.watchedAiredCount} épisodes vus sur ${progress.airedCount}`}
              />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}

function SignOutButton() {
  const { signOut } = useAuth()
  const [pending, setPending] = useState(false)
  return (
    <Button
      variant="secondary"
      className="mt-4 w-full"
      disabled={pending}
      onClick={() => {
        setPending(true)
        void signOut()
      }}
    >
      Se déconnecter
    </Button>
  )
}
