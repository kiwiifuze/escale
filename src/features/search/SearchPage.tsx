import { useLiveQuery } from 'dexie-react-hooks'
import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { library } from '../../data/library'
import { Button } from '../../ui/Button'
import { EmptyState } from '../../ui/EmptyState'
import { PageTitle } from '../../ui/PageTitle'
import { SearchResultCard } from './SearchResultCard'
import { useShowSearch } from './useShowSearch'

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  // Le champ a sa propre valeur, mise à jour immédiatement : les claviers Android composent les
  // mots lettre par lettre, et une valeur qui suit l'URL avec un temps de retard casse la saisie.
  const [query, setQuery] = useState(() => params.get('q') ?? '')

  // La requête est recopiée dans l'URL : un retour arrière retrouve les mêmes résultats.
  useEffect(() => {
    setParams(query ? { q: query } : {}, { replace: true })
  }, [query, setParams])

  const { state, retry } = useShowSearch(query)
  const followed = useLiveQuery(() => library.followedShowIds(), [], new Set<number>())

  return (
    <>
      <PageTitle>Rechercher une série</PageTitle>

      <label className="relative mb-6 block lg:max-w-xl">
        <span className="sr-only">Rechercher une série</span>
        <Search
          aria-hidden
          size={20}
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher une série..."
          enterKeyHint="search"
          autoComplete="off"
          className="h-12 w-full rounded-input border border-border bg-surface-raised pr-3 pl-10 text-body-lg text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
        />
      </label>

      {state.status === 'idle' && (
        <EmptyState>Cherche une série ou un anime par son titre.</EmptyState>
      )}

      {state.status === 'loading' && (
        <p role="status" className="text-small text-ink-muted">
          Recherche en cours…
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert" className="rounded-card bg-surface p-4 shadow-soft">
          <p className="mb-3 text-small text-ink">{state.message}</p>
          <Button variant="secondary" onClick={retry}>
            Réessayer
          </Button>
        </div>
      )}

      {state.status === 'success' && state.results.length === 0 && (
        <EmptyState>
          Aucun résultat pour « {query.trim()} ». Vérifie l'orthographe ou essaie le titre original.
        </EmptyState>
      )}

      {state.status === 'success' && state.results.length > 0 && (
        <ul aria-label="Résultats" className="grid items-start gap-3 lg:grid-cols-2">
          {state.results.map((show) => (
            <li key={show.id}>
              <SearchResultCard show={show} followed={followed.has(show.id)} />
            </li>
          ))}
        </ul>
      )}

      <p className="mt-8 text-caption text-ink-muted">
        Données fournies par{' '}
        <a href="https://www.tvmaze.com" target="_blank" rel="noreferrer" className="underline">
          TVmaze
        </a>{' '}
        (CC BY-SA).
      </p>
    </>
  )
}
