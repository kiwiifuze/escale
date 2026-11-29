/**
 * Doublures de test pour l'authentification et les données du compte (Supabase).
 * Branchées globalement dans setup.ts : aucun test unitaire ou de composant n'appelle le réseau.
 * (Pas d'import d'exécution des modules remplacés, pour éviter les cycles avec vi.mock.)
 */
import type { AuthApi, AuthEvent, AuthUser } from '../data/auth'
import type { RemoteLibrary, RemoteShow, RemoteWatched } from '../data/remote'

export const TEST_USER: AuthUser = {
  id: '00000000-0000-4000-a000-0000000000aa',
  email: 'moi@escale.test',
}
/** Mot de passe fictif du compte de test (aucun service réel). */
export const TEST_PASSWORD = 'Motdepasse123'

type Listener = (event: AuthEvent, user: AuthUser | null) => void

function createFakeAuth() {
  let user: AuthUser | null = TEST_USER
  const listeners = new Set<Listener>()
  const emit = (event: AuthEvent, current: AuthUser | null) =>
    listeners.forEach((listener) => listener(event, current))

  const fake = {
    resetRequests: [] as string[],
    updatedPasswords: [] as string[],

    async getUser() {
      return user
    },
    onChange(listener: Listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async signIn(email: string, password: string) {
      if (email.trim() !== TEST_USER.email || password !== TEST_PASSWORD) {
        throw new Error('E-mail ou mot de passe incorrect.')
      }
      user = TEST_USER
      emit('signed-in', user)
    },
    async signOut() {
      user = null
      emit('signed-out', null)
    },
    async requestPasswordReset(email: string) {
      fake.resetRequests.push(email)
    },
    async updatePassword(password: string) {
      fake.updatedPasswords.push(password)
    },

    /** Simule l'arrivée depuis le lien « mot de passe oublié ». */
    startRecovery() {
      user = TEST_USER
      emit('password-recovery', user)
    },
    reset({ signedIn = true } = {}) {
      user = signedIn ? TEST_USER : null
      listeners.clear()
      fake.resetRequests = []
      fake.updatedPasswords = []
    },
  } satisfies AuthApi & Record<string, unknown>

  return fake
}

function createFakeRemote() {
  const shows = new Map<number, RemoteShow>()
  const watched = new Map<number, RemoteWatched>()
  let failure: Error | null = null

  const guard = () => {
    if (failure) throw failure
  }

  const fake = {
    shows,
    watched,

    async fetchAll() {
      guard()
      return { shows: [...shows.values()], watched: [...watched.values()] }
    },
    async addShow(show: RemoteShow, entries: RemoteWatched[]) {
      guard()
      shows.set(show.showId, show)
      entries.forEach((entry) => watched.set(entry.episodeId, entry))
    },
    async removeShow(showId: number) {
      guard()
      shows.delete(showId)
      for (const [id, entry] of watched) if (entry.showId === showId) watched.delete(id)
    },
    async setWatchedMany(entries: RemoteWatched[], isWatched: boolean) {
      guard()
      for (const entry of entries) {
        if (isWatched) watched.set(entry.episodeId, entry)
        else watched.delete(entry.episodeId)
      }
    },
    async updateShow(
      showId: number,
      patch: Partial<Pick<RemoteShow, 'rating' | 'favorite' | 'stoppedAt'>>,
    ) {
      guard()
      const show = shows.get(showId)
      if (show) shows.set(showId, { ...show, ...patch })
    },
    async importAll(newShows: RemoteShow[], newWatched: RemoteWatched[]) {
      guard()
      newShows.forEach((show) => shows.has(show.showId) || shows.set(show.showId, show))
      newWatched.forEach(
        (entry) => watched.has(entry.episodeId) || watched.set(entry.episodeId, entry),
      )
    },

    /** Les prochains appels échoueront avec cette erreur (null pour rétablir). */
    failWith(error: Error | null) {
      failure = error
    },
    reset() {
      shows.clear()
      watched.clear()
      failure = null
    },
  } satisfies RemoteLibrary & Record<string, unknown>

  return fake
}

export const fakeAuth = createFakeAuth()
export const fakeRemote = createFakeRemote()
