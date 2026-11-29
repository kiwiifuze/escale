import '@testing-library/jest-dom/vitest'
// IndexedDB en mémoire pour les tests (jsdom n'en fournit pas).
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { db } from '../data/db'
import { fakeAuth, fakeRemote } from './fakes'

// Authentification et données du compte : doublures en mémoire (voir fakes.ts).
// Par défaut, l'utilisateur de test est connecté et son compte est vide.
vi.mock('../data/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/auth')>()
  const fakes = await import('./fakes')
  return { ...actual, auth: fakes.fakeAuth }
})

vi.mock('../data/remote', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/remote')>()
  const fakes = await import('./fakes')
  return { ...actual, remote: fakes.fakeRemote }
})

afterEach(async () => {
  cleanup()
  fakeAuth.reset()
  fakeRemote.reset()
  await Promise.all(db.tables.map((table) => table.clear()))
})
