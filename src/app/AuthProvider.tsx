/**
 * Session de l'utilisateur et synchronisation de sa bibliothèque.
 *
 * À la connexion, la copie locale est remplacée par les données du compte. Tant que cette copie
 * n'appartient pas au compte connecté, les écrans attendent (`ready: false`) ; si elle lui
 * appartient déjà (réouverture de l'app), ils s'affichent tout de suite et la synchro se fait en fond.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { auth, type AuthUser } from '../data/auth'
import { library } from '../data/library'
import { useToast } from '../ui/toast-context'
import { AuthContext, type AuthState } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const syncedUserId = useRef<string | null>(null)
  // Arrivée par le lien « mot de passe oublié » : repéré dans l'URL avant que Supabase ne la lise.
  // Tant que le nouveau mot de passe n'est pas choisi, la session ne doit pas ouvrir l'application.
  const recoveryPending = useRef(
    typeof window !== 'undefined' && /type=recovery/.test(window.location.hash),
  )

  const enterRecovery = useCallback((user: AuthUser | null) => {
    recoveryPending.current = true
    setState({ status: 'recovery', user })
  }, [])

  const startSession = useCallback(
    async (user: AuthUser) => {
      // Compte déjà synchronisé dans cette session (ex. retour du « mot de passe oublié ») :
      // on rouvre simplement l'application.
      if (syncedUserId.current === user.id) {
        setState({ status: 'signed-in', user, ready: true })
        return
      }
      syncedUserId.current = user.id

      const ready = (await library.accountOwner()) === user.id
      setState({ status: 'signed-in', user, ready })

      try {
        const { imported } = await library.syncFromRemote(user.id)
        if (imported > 0) {
          toast(
            imported === 1
              ? '1 série de cet appareil ajoutée à ton compte.'
              : `${imported} séries de cet appareil ajoutées à ton compte.`,
          )
        }
      } catch {
        // Hors ligne : on garde la copie locale si elle appartient à ce compte.
      } finally {
        setState((current) =>
          current.status === 'signed-in' && current.user.id === user.id
            ? { ...current, ready: true }
            : current,
        )
      }
    },
    [toast],
  )

  useEffect(() => {
    let active = true

    const unsubscribe = auth.onChange((event, user) => {
      if (!active) return
      if (event === 'password-recovery' || (event === 'signed-in' && recoveryPending.current)) {
        enterRecovery(user)
      } else if (event === 'signed-in' && user) {
        void startSession(user)
      } else {
        syncedUserId.current = null
        recoveryPending.current = false
        setState({ status: 'signed-out' })
      }
    })

    // Session déjà enregistrée sur l'appareil (l'événement initial peut arriver avant l'abonnement).
    auth.getUser().then(
      (user) => {
        if (!active) return
        if (user && recoveryPending.current) enterRecovery(user)
        else if (user) void startSession(user)
        else
          setState((current) => (current.status === 'loading' ? { status: 'signed-out' } : current))
      },
      () => active && setState({ status: 'signed-out' }),
    )

    return () => {
      active = false
      unsubscribe()
    }
  }, [startSession, enterRecovery])

  const signOut = useCallback(async () => {
    recoveryPending.current = false
    try {
      await auth.signOut()
    } catch {
      // Hors ligne : la session locale est tout de même effacée par Supabase.
    }
    // Les données du compte ne restent pas sur l'appareil après la déconnexion.
    await library.clearAccountData()
    syncedUserId.current = null
    setState({ status: 'signed-out' })
  }, [])

  const finishRecovery = useCallback(async () => {
    recoveryPending.current = false
    const user = await auth.getUser()
    if (user) await startSession(user)
    else setState({ status: 'signed-out' })
  }, [startSession])

  return <AuthContext value={{ state, signOut, finishRecovery }}>{children}</AuthContext>
}
