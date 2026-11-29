import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { createSupabaseRemote, PAGE_SIZE, RemoteError } from './remote'

type Row = Record<string, unknown>
type Result = { data: Row[] | null; error: { message: string; code?: string } | null }

/** Faux client Supabase : tables en mémoire, réponses plafonnées à PAGE_SIZE comme en production. */
function fakeClient(tables: Record<string, Row[]>, failure?: Result['error']) {
  const ranges: Array<[string, number, number]> = []
  const client = {
    from(table: string) {
      return {
        select() {
          return {
            order() {
              return {
                range(from: number, to: number): PromiseLike<Result> {
                  ranges.push([table, from, to])
                  if (failure) return Promise.resolve({ data: null, error: failure })
                  const capped = Math.min(to, from + PAGE_SIZE - 1)
                  return Promise.resolve({
                    data: (tables[table] ?? []).slice(from, capped + 1),
                    error: null,
                  })
                },
              }
            },
          }
        },
      }
    },
  }
  return { client: client as unknown as SupabaseClient, ranges }
}

const watchedRows = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    episode_id: index + 1,
    show_id: 1,
    watched_at: '2026-11-29T12:00:00Z',
  }))

describe('fetchAll', () => {
  it('récupère plus de 1 000 épisodes vus, page par page', async () => {
    const { client, ranges } = fakeClient({
      user_shows: [{ show_id: 1, added_at: '2026-11-29T12:00:00Z', rating: 4, favorite: true }],
      watched_episodes: watchedRows(2345),
    })

    const { shows, watched } = await createSupabaseRemote(() => client).fetchAll()

    expect(shows).toEqual([
      { showId: 1, addedAt: '2026-11-29T12:00:00Z', rating: 4, favorite: true },
    ])
    expect(watched).toHaveLength(2345)
    expect(watched.at(-1)).toEqual({
      episodeId: 2345,
      showId: 1,
      watchedAt: '2026-11-29T12:00:00Z',
    })
    expect(ranges.filter(([table]) => table === 'watched_episodes')).toEqual([
      ['watched_episodes', 0, 999],
      ['watched_episodes', 1000, 1999],
      ['watched_episodes', 2000, 2999],
    ])
  })

  it('s’arrête après une page incomplète (exactement 1 000 lignes : une page de plus, vide)', async () => {
    const { client, ranges } = fakeClient({ user_shows: [], watched_episodes: watchedRows(1000) })

    const { watched } = await createSupabaseRemote(() => client).fetchAll()

    expect(watched).toHaveLength(1000)
    expect(ranges.filter(([table]) => table === 'watched_episodes')).toHaveLength(2)
  })
})

describe('messages d’erreur', () => {
  async function errorFor(code: string) {
    const { client } = fakeClient({}, { message: 'refusé', code })
    return createSupabaseRemote(() => client)
      .fetchAll()
      .catch((error: unknown) => error)
  }

  it.each(['PGRST301', 'PGRST302', 'PGRST303'])('%s : session expirée', async (code) => {
    expect(await errorFor(code)).toMatchObject({ kind: 'unauthorized' })
  })

  it('42501 (règle de sécurité) n’est pas présenté comme une session expirée', async () => {
    const error = await errorFor('42501')
    expect(error).toBeInstanceOf(RemoteError)
    expect(error).toMatchObject({ kind: 'server' })
    expect((error as Error).message).not.toMatch(/session/i)
  })
})
