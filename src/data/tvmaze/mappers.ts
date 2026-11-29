/** Conversion des objets TVmaze vers les types du domaine. */
import type { BroadcastStatus, Episode, Show } from '../../domain/types'
import type { TvmazeEpisode, TvmazeShow } from './schemas'

export function toShow(raw: TvmazeShow): Show {
  return {
    id: raw.id,
    name: raw.name,
    kind: raw.genres.includes('Anime') ? 'anime' : 'series',
    year: parseYear(raw.premiered),
    posterUrl: httpsOnly(raw.image?.medium ?? raw.image?.original ?? null),
    status: toBroadcastStatus(raw.status),
    network: raw.network?.name ?? raw.webChannel?.name ?? null,
    sourceUrl: httpsOnly(raw.url) ?? raw.url,
  }
}

/** Garde uniquement les épisodes réguliers (les spéciaux sont exclus au MVP). */
export function toEpisodes(showId: number, raw: readonly TvmazeEpisode[]): Episode[] {
  return raw.flatMap((episode) => {
    const isRegular = (episode.type ?? 'regular') === 'regular'
    if (!isRegular || episode.number == null) return []

    return [
      {
        id: episode.id,
        showId,
        season: episode.season,
        number: episode.number,
        name: episode.name?.trim() || `Épisode ${episode.number}`,
        runtime: episode.runtime ?? null,
        airstamp: normalizeAirstamp(episode.airstamp),
      },
    ]
  })
}

function toBroadcastStatus(status: string | null | undefined): BroadcastStatus {
  switch (status) {
    case 'Running':
    case 'To Be Determined':
      return 'running'
    case 'Ended':
      return 'ended'
    case 'In Development':
      return 'upcoming'
    default:
      return 'unknown'
  }
}

function parseYear(date: string | null | undefined): number | null {
  const year = Number.parseInt(date?.slice(0, 4) ?? '', 10)
  return Number.isNaN(year) ? null : year
}

/** Les images TVmaze sont servies en http et https ; on force https. */
function httpsOnly(url: string | null): string | null {
  return url ? url.replace(/^http:\/\//, 'https://') : null
}

/** Rejette les dates invalides ; normalise au format ISO UTC. */
function normalizeAirstamp(airstamp: string | null | undefined): string | null {
  if (!airstamp) return null
  const time = Date.parse(airstamp)
  return Number.isNaN(time) ? null : new Date(time).toISOString()
}
