import { useSyncExternalStore } from 'react'
import { isAndroidApp } from '../app/platform'

/** Largeur à partir de laquelle le site passe à l'interface bureau (= `lg` de Tailwind). */
export const DESKTOP_QUERY = '(min-width: 1024px)'

/** État d'une media query, mis à jour en direct. Sans `matchMedia` (tests), renvoie false. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== 'function') return () => {}
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  )
}

/**
 * Interface bureau (barre latérale, plusieurs colonnes) ou mobile (navigation en bas).
 * L'application Android utilise toujours l'interface mobile, même sur tablette.
 */
export function useIsDesktop(): boolean {
  const wide = useMediaQuery(DESKTOP_QUERY)
  return wide && !isAndroidApp
}
