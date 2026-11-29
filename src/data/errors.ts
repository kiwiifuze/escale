import { RemoteError } from './remote'
import { TvmazeError } from './tvmaze/client'

/** Message lisible par l'utilisateur pour une erreur venant de la couche data. */
export function userMessage(error: unknown): string {
  if (error instanceof RemoteError) return error.message
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'Tu es hors ligne. Réessaie quand la connexion sera revenue.'
  }
  if (error instanceof TvmazeError) return error.message
  return 'Une erreur inattendue est survenue.'
}
