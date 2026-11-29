import { Check, LoaderCircle, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { showPath } from '../../app/paths'
import type { Show } from '../../domain/types'
import { Poster } from '../../ui/Poster'
import { kindLabel } from '../../ui/labels'
import { StartingPointPicker } from '../add/StartingPointPicker'
import { useAddShow } from '../add/useAddShow'

export function SearchResultCard({ show, followed }: { show: Show; followed: boolean }) {
  const { state, start, confirm, cancel } = useAddShow(show)
  const meta = [show.year, kindLabel[show.kind], show.network].filter(Boolean).join(' · ')

  return (
    <article aria-label={show.name} className="rounded-card bg-surface p-3 shadow-soft">
      <div className="flex items-center gap-3">
        {/* Le clic sur la carte ouvre la page série (UX §5) ; « + » ajoute directement. */}
        <Link to={showPath(show.id)} className="flex min-w-0 flex-1 items-center gap-3">
          <Poster src={show.posterUrl} size="search" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-body-lg font-semibold text-ink">{show.name}</h2>
            {meta && <p className="truncate text-small text-ink-muted">{meta}</p>}
          </div>
        </Link>

        {followed ? (
          <span className="flex shrink-0 items-center gap-1 text-small text-brand">
            <Check aria-hidden size={16} /> Suivie
          </span>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={state.step === 'loading' || state.step === 'asking'}
            aria-label={`Ajouter ${show.name}`}
            className="flex size-11 shrink-0 items-center justify-center rounded-button bg-progress text-brand disabled:opacity-50"
          >
            {state.step === 'loading' ? (
              <LoaderCircle aria-hidden size={20} className="animate-spin" />
            ) : (
              <Plus aria-hidden size={22} />
            )}
          </button>
        )}
      </div>

      {state.step === 'asking' && !followed && (
        <StartingPointPicker episodes={state.episodes} onConfirm={confirm} onCancel={cancel} />
      )}

      {state.step === 'error' && (
        <p role="alert" className="mt-3 text-small text-brand">
          {state.message}
        </p>
      )}
    </article>
  )
}
