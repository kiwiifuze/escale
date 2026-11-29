/**
 * Note de 0,5 à 5 étoiles (par demi-étoile) et coup de cœur (architecture §5).
 * Chaque étoile a deux zones : la moitié gauche donne la demi-étoile, la droite l'étoile entière.
 * Accessible : les 10 notes forment un groupe de boutons radio ; recliquer sur la note la retire.
 * Couleur : rose de la marque pour les éléments actifs (DA §2), contours neutres sinon.
 */
import { Heart, Star } from 'lucide-react'
import { formatRating, ratingLabel, starFill } from '../domain/rating'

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
  function ratingButton(value: number, side: 'left' | 'right') {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={rating === value}
        aria-label={ratingLabel(value)}
        title={rating === value ? 'Retirer la note' : ratingLabel(value)}
        disabled={disabled}
        onClick={() => onRatingChange(rating === value ? null : value)}
        className={`absolute inset-y-0 w-1/2 disabled:cursor-default ${side === 'left' ? 'left-0' : 'right-0'}`}
      />
    )
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div
        role="radiogroup"
        aria-label="Ma note"
        className={`flex items-center ${disabled ? 'opacity-50' : ''}`}
      >
        {STARS.map((star) => (
          <span key={star} className="relative flex size-11 items-center justify-center">
            <StarIcon fill={starFill(star, rating)} size={28} />
            {ratingButton(star - 0.5, 'left')}
            {ratingButton(star, 'right')}
          </span>
        ))}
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

/** Étoile vide (contour neutre), pleine, ou à moitié (étoile pleine recouvrant la moitié gauche). */
function StarIcon({ fill, size }: { fill: 'full' | 'half' | 'empty'; size: number }) {
  return (
    <span aria-hidden className="pointer-events-none relative inline-flex">
      <Star size={size} strokeWidth={1.5} className="text-ink-disabled" />
      {fill !== 'empty' && (
        <Star
          size={size}
          strokeWidth={1.5}
          className={`absolute inset-0 fill-brand text-brand ${
            fill === 'half' ? '[clip-path:inset(0_50%_0_0)]' : ''
          }`}
        />
      )}
    </span>
  )
}

/** Résumé compact pour les cartes : « ♥ ★ 4,5 ». Rien si ni note ni coup de cœur. */
export function RatingBadge({ rating, favorite }: { rating: number | null; favorite: boolean }) {
  if (rating === null && !favorite) return null
  const label = [
    favorite ? 'Coup de cœur' : null,
    rating !== null ? `noté ${formatRating(rating)} sur 5` : null,
  ]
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
          {formatRating(rating)}
        </>
      )}
    </span>
  )
}
