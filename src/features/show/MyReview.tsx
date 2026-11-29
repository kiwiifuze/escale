/** « Mon avis » : note de 1 à 5 étoiles et coup de cœur d'une série suivie. */
import { useState } from 'react'
import { userMessage } from '../../data/errors'
import { library, type LibraryEntry } from '../../data/library'
import { RatingControl } from '../../ui/RatingControl'
import { useToast } from '../../ui/toast-context'

export function MyReview({ entry }: { entry: LibraryEntry }) {
  const toast = useToast()
  const [pending, setPending] = useState(false)

  async function save(change: () => Promise<void>) {
    setPending(true)
    try {
      await change()
    } catch (error) {
      toast(userMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-label="Mon avis" className="mb-4 rounded-card bg-surface px-2 py-1 shadow-soft">
      <RatingControl
        rating={entry.rating}
        favorite={entry.favorite}
        disabled={pending}
        onRatingChange={(rating) => void save(() => library.setRating(entry.showId, rating))}
        onFavoriteChange={(favorite) =>
          void save(() => library.setFavorite(entry.showId, favorite))
        }
      />
    </section>
  )
}
