/**
 * Notes personnelles : de 0,5 à 5 étoiles, par demi-étoile (architecture §5).
 */

export const MIN_RATING = 0.5
export const MAX_RATING = 5

/** Les 10 notes possibles : 0,5 ; 1 ; 1,5 … 5. */
export const RATING_VALUES: readonly number[] = Array.from(
  { length: 10 },
  (_, index) => (index + 1) / 2,
)

export function isValidRating(rating: number): boolean {
  return (
    Number.isFinite(rating) &&
    rating >= MIN_RATING &&
    rating <= MAX_RATING &&
    Number.isInteger(rating * 2)
  )
}

/** « 4,5 » (virgule décimale française, sans « ,0 » pour les notes entières). */
export function formatRating(rating: number): string {
  return rating.toLocaleString('fr-FR', { maximumFractionDigits: 1 })
}

/** « 0,5 étoile », « 1,5 étoile », « 2 étoiles » (singulier en dessous de 2). */
export function ratingLabel(rating: number): string {
  return `${formatRating(rating)} ${rating < 2 ? 'étoile' : 'étoiles'}`
}

/** Remplissage d'une étoile (1 à 5) pour une note : pleine, à moitié ou vide. */
export function starFill(star: number, rating: number | null): 'full' | 'half' | 'empty' {
  if (rating === null) return 'empty'
  if (rating >= star) return 'full'
  if (rating >= star - 0.5) return 'half'
  return 'empty'
}
