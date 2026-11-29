/**
 * Note de 1 à 5 étoiles et coup de cœur (architecture §5).
 * Accessible : les étoiles forment un groupe de boutons radio ; recliquer sur la note la retire.
 * Couleur : rose de la marque pour les éléments actifs (DA §2), contours neutres sinon.
 */
import { Heart, Star } from 'lucide-react'

const STARS = [1, 2, 3, 4, 5] as const

interface Props {
  rating: number | null
  favorite: boolean
  disabled?: boolean
  onRatingChange: (rating: number | null) => void
  onFavoriteChange: (favorite: boolean) => void
}

export function RatingControl({
  rating,
  favorite,
  disabled = false,
  onRatingChange,
  onFavoriteChange,
}: Props) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div role="radiogroup" aria-label="Ma note" className="flex items-center">
        {STARS.map((value) => {
          const filled = rating !== null && value <= rating
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={value === 1 ? '1 étoile' : `${value} étoiles`}
              title={rating === value ? 'Retirer la note' : undefined}
              disabled={disabled}
              onClick={() => onRatingChange(rating === value ? null : value)}
              className="flex size-11 items-center justify-center disabled:opacity-50"
            >
              <Star
                aria-hidden
                size={28}
                strokeWidth={1.5}
                className={filled ? 'fill-brand text-brand' : 'text-ink-disabled'}
              />
            </button>
          )
        })}
      </div>

      <button
        type="button"
        aria-pressed={favorite}
        aria-label="Coup de cœur"
        disabled={disabled}
        onClick={() => onFavoriteChange(!favorite)}
        className="flex size-11 items-center justify-center disabled:opacity-50"
      >
        <Heart
          aria-hidden
          size={28}
          strokeWidth={1.5}
          className={favorite ? 'fill-brand text-brand' : 'text-ink-disabled'}
        />
      </button>
    </div>
  )
}

/** Résumé compact pour les cartes : « ♥ ★ 4 ». Rien si ni note ni coup de cœur. */
export function RatingBadge({ rating, favorite }: { rating: number | null; favorite: boolean }) {
  if (rating === null && !favorite) return null
  const label = [favorite ? 'Coup de cœur' : null, rating !== null ? `noté ${rating} sur 5` : null]
    .filter(Boolean)
    .join(', ')

  return (
    <span
      aria-label={label}
      role="img"
      className="flex shrink-0 items-center gap-1 text-caption text-brand"
    >
      {favorite && <Heart aria-hidden size={14} className="fill-brand" />}
      {rating !== null && (
        <>
          <Star aria-hidden size={14} className="fill-brand" />
          {rating}
        </>
      )}
    </span>
  )
}
