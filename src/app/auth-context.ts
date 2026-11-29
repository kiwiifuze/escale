import { createContext, useContext } from 'react'
import type { AuthUser } from '../data/auth'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** Arrivée depuis le lien « mot de passe oublié » : choisir un nouveau mot de passe. */
  | { status: 'recovery'; user: AuthUser | null }
  | {
      status: 'signed-in'
      user: AuthUser
      /** La copie locale de la bibliothèque correspond à ce compte (affichable). */
      ready: boolean
    }

export interface AuthContextValue {
  state: AuthState
  signOut: () => Promise<void>
  /** Après le choix d'un nouveau mot de passe : ouvre l'application. */
  finishRecovery: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth doit être utilisé dans un AuthProvider')
  return value
}

/** Utilisateur connecté (à utiliser dans les écrans protégés). */
export function useCurrentUser(): AuthUser {
  const { state } = useAuth()
  if (state.status !== 'signed-in') throw new Error('Aucun utilisateur connecté')
  return state.user
}
