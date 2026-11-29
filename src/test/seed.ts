/** Remplit la base de test avec des séries synthétiques. */
import { db } from '../data/db'
import type { Episode, Show } from '../domain/types'

const DAY_MS = 24 * 60 * 60 * 1000

/** Date ISO relative à maintenant, en jours (négatif = passé). */
export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString()
}

export async function seedShow(
  show: Show,
  episodes: Episode[],
  {
    followed = true,
    watched = [] as number[],
    rating = null as number | null,
    favorite = false,
    stopped = false,
  } = {},
) {
  // Cache « frais » : aucune resynchronisation TVmaze ne sera tentée.
  await db.shows.put({ ...show, syncedAt: new Date().toISOString() })
  await db.episodes.bulkPut(episodes)
  if (followed) {
    const now = new Date().toISOString()
    await db.library.put({
      showId: show.id,
      addedAt: now,
      rating,
      favorite,
      stoppedAt: stopped ? now : null,
    })
    await db.watched.bulkPut(
      watched.map((episodeId) => ({ episodeId, showId: show.id, watchedAt: now })),
    )
  }
}

export async function clearDatabase() {
  await Promise.all(db.tables.map((table) => table.clear()))
}
