/**
 * Page série (UX §6) : informations, progression, prochain épisode, saisons, épisodes.
 * Fonctionne aussi pour une série non suivie (ouverte depuis la Recherche).
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { paths } from '../../app/paths'
import { library, type LibraryEntry, type ShowSnapshot } from '../../data/library'
import { computeProgress, defaultSeason } from '../../domain/progress'
import { Button } from '../../ui/Button'
import { PageTitle } from '../../ui/PageTitle'
import { Poster } from '../../ui/Poster'
import { broadcastLabel, kindLabel } from '../../ui/labels'
import { useNow } from '../../ui/useNow'
import { EpisodeList } from './EpisodeList'
import { FollowActions } from './FollowActions'
import { MyReview } from './MyReview'
import { ProgressSummary } from './ProgressSummary'
import { StopButton, StoppedNotice } from './StopControl'
import { useShowDetails } from './useShowDetails'

export function ShowPage() {
  const showId = Number(useParams().showId)
  const navigate = useNavigate()

  function goBack() {
    // Retour à l'écran précédent ; à défaut (lien ouvert directement), la bibliothèque.
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(paths.library)
  }

  return (
    <>
      <button
        type="button"
        onClick={goBack}
        className="-ml-1 mb-4 flex items-center gap-1 text-small text-ink-muted"
      >
        <ArrowLeft aria-hidden size={18} /> Retour
      </button>

      {Number.isInteger(showId) && showId > 0 ? (
        <ShowDetails key={showId} showId={showId} />
      ) : (
        <p role="alert">Série introuvable.</p>
      )}
    </>
  )
}

function ShowDetails({ showId }: { showId: number }) {
  const { state, retry } = useShowDetails(showId)

  if (state.status === 'loading') {
    return (
      <p role="status" className="text-small text-ink-muted">
        Chargement…
      </p>
    )
  }

  if (state.status === 'error') {
    return (
      <div role="alert" className="rounded-card bg-surface p-4 shadow-soft">
        <p className="mb-3 text-small text-ink">{state.message}</p>
        <Button variant="secondary" onClick={retry}>
          Réessayer
        </Button>
      </div>
    )
  }

  return <ShowContent snapshot={state.snapshot} />
}

function ShowContent({ snapshot }: { snapshot: ShowSnapshot }) {
  const showId = snapshot.show.id
  // null : série non suivie ; undefined : lecture en cours.
  const entry = useLiveQuery(async () => (await library.entry(showId)) ?? null, [showId])
  const watchedIds = useLiveQuery(() => library.watchedIds(showId), [showId])

  // On attend la progression : sans elle, la saison affichée par défaut serait fausse.
  if (entry === undefined || watchedIds === undefined) {
    return (
      <p role="status" className="text-small text-ink-muted">
        Chargement…
      </p>
    )
  }

  return <LoadedShow snapshot={snapshot} entry={entry} watchedIds={watchedIds} />
}

function LoadedShow({
  snapshot: { show, episodes },
  entry,
  watchedIds,
}: {
  snapshot: ShowSnapshot
  entry: LibraryEntry | null
  watchedIds: ReadonlySet<number>
}) {
  const followed = entry !== null
  const now = useNow()
  const progress = computeProgress(show, episodes, watchedIds, now)

  const meta = [show.year, kindLabel[show.kind], show.network, broadcastLabel[show.status]]
    .filter(Boolean)
    .join(' · ')

  // Mobile : une colonne. Bureau : informations, avis et progression à gauche (restent visibles),
  // saisons et épisodes à droite.
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <div className="lg:sticky lg:top-10">
        <header className="mb-6 flex gap-4 lg:flex-col">
          <Poster src={show.posterUrl} size="detail" />
          <div className="flex min-w-0 flex-col gap-2">
            <PageTitle>{show.name}</PageTitle>
            <p className="-mt-5 text-small text-ink-muted">{meta}</p>
            <a
              href={show.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-caption text-ink-muted underline"
            >
              Voir sur TVmaze <ExternalLink aria-hidden size={12} />
            </a>
          </div>
        </header>

        {entry ? (
          <>
            <StoppedNotice entry={entry} name={show.name} />
            <MyReview entry={entry} />
            <ProgressSummary progress={progress} now={now} />
          </>
        ) : (
          <FollowActions show={show} />
        )}
      </div>

      <div>
        <EpisodeList
          episodes={episodes}
          watchedIds={watchedIds}
          editable={followed}
          initialSeason={defaultSeason(episodes, progress)}
          now={now}
        />

        {entry && (
          <div className="flex flex-col">
            <StopButton entry={entry} name={show.name} />
            <FollowActions show={show} followed />
          </div>
        )}
      </div>
    </div>
  )
}
