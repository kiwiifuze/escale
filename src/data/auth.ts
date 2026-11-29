/**
 * Authentification (Supabase Auth, e-mail + mot de passe).
 * Escale est mono-utilisateur : les inscriptions sont fermées, il n'y a donc pas d'écran d'inscription.
 */
import type { AuthError, Session } from '@supabase/supabase-js'
import { getSupabase } from './supabase'

export interface AuthUser {
  id: string
  email: string | null
}

export type AuthEvent = 'signed-in' | 'signed-out' | 'password-recovery'

export class AuthFailure extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthFailure'
  }
}

export interface AuthApi {
  getUser(): Promise<AuthUser | null>
  /** Abonnement aux changements de session ; renvoie la fonction de désabonnement. */
  onChange(listener: (event: AuthEvent, user: AuthUser | null) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  /** Envoie l'e-mail « mot de passe oublié » ; le lien ramène sur `redirectTo`. */
  requestPasswordReset(email: string, redirectTo: string): Promise<void>
  updatePassword(password: string): Promise<void>
}

const toUser = (session: Session | null): AuthUser | null =>
  session ? { id: session.user.id, email: session.user.email ?? null } : null

/** Messages en français pour les erreurs Supabase Auth les plus courantes. */
export function authMessage(error: Pick<AuthError, 'message'> & { code?: string }): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'E-mail ou mot de passe incorrect.'
    case 'weak_password':
      return 'Mot de passe trop faible : au moins 10 caractères, avec majuscules, minuscules et chiffres.'
    case 'same_password':
      return 'Le nouveau mot de passe doit être différent de l’ancien.'
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Trop de tentatives. Réessaie dans quelques minutes.'
    case 'email_not_confirmed':
      return 'Adresse e-mail non confirmée.'
  }
  if (/fetch|network/i.test(error.message)) {
    return 'Connexion impossible. Vérifie ta connexion Internet.'
  }
  return 'La connexion a échoué. Réessaie.'
}

async function check(promise: Promise<{ error: AuthError | null }>): Promise<void> {
  let error: AuthError | null
  try {
    ;({ error } = await promise)
  } catch (caught) {
    throw new AuthFailure(
      authMessage({ message: caught instanceof Error ? caught.message : String(caught) }),
    )
  }
  if (error) throw new AuthFailure(authMessage(error))
}

export const auth: AuthApi = {
  async getUser() {
    const { data } = await getSupabase().auth.getSession()
    return toUser(data.session)
  },

  onChange(listener) {
    const { data } = getSupabase().auth.onAuthStateChange((event, session) => {
      // Pas d'appel Supabase ici (recommandation Supabase) : on se contente de transmettre.
      if (event === 'PASSWORD_RECOVERY') listener('password-recovery', toUser(session))
      else if (event === 'SIGNED_OUT' || !session) listener('signed-out', null)
      else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
        listener('signed-in', toUser(session))
      }
    })
    return () => data.subscription.unsubscribe()
  },

  signIn: (email, password) =>
    check(getSupabase().auth.signInWithPassword({ email: email.trim(), password })),

  signOut: () => check(getSupabase().auth.signOut()),

  requestPasswordReset: (email, redirectTo) =>
    check(getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo })),

  updatePassword: (password) => check(getSupabase().auth.updateUser({ password })),
}
