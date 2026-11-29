/**
 * Fixtures e2e : un compte jetable par test (créé puis supprimé sur le Supabase local),
 * TVmaze simulé, et une aide pour se connecter.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { test as base, expect, type Page } from '@playwright/test'
import { localSupabase } from './supabase-env.ts'
import { mockTvmaze } from './tvmaze-mock.ts'

export interface Account {
  id: string
  email: string
  password: string
}

async function admin(path: string, init: RequestInit = {}) {
  const { url, serviceRoleKey } = localSupabase()
  const response = await fetch(`${url}/auth/v1/admin/${path}`, {
    ...init,
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
  })
  if (!response.ok) throw new Error(`Admin Supabase ${path} : HTTP ${response.status}`)
  return response.status === 204 ? null : response.json()
}

/**
 * Insère des lignes directement en base (clé d'administration locale, sans passer par RLS) :
 * prépare un compte avec beaucoup de données sans les saisir une à une dans l'interface.
 */
export async function seedRows(table: string, rows: Record<string, unknown>[]) {
  const { url, serviceRoleKey } = localSupabase()
  const response = await fetch(`${url}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(rows),
  })
  if (!response.ok) throw new Error(`Insertion dans ${table} : HTTP ${response.status}`)
}

export const test = base.extend<{ account: Account }>({
  // Playwright exige un motif d'objet (même vide) pour détecter les dépendances d'une fixture.
  // eslint-disable-next-line no-empty-pattern
  account: async ({}, provide) => {
    // Mot de passe aléatoire conforme à la politique (minuscules, majuscules, chiffres).
    const password = `Aa1${randomBytes(9).toString('base64url')}`
    const email = `e2e-${randomUUID()}@escale.test`
    const user = (await admin('users', {
      method: 'POST',
      body: JSON.stringify({ email, password, email_confirm: true }),
    })) as { id: string }

    await provide({ id: user.id, email, password })

    // Supprimer le compte supprime aussi ses données (cascade en base).
    await admin(`users/${user.id}`, { method: 'DELETE' })
  },

  page: async ({ page }, provide) => {
    await mockTvmaze(page)
    await provide(page)
  },
})

export { expect }

/** Ouvre `path`, se connecte depuis l'écran de connexion et attend l'application. */
export async function signIn(page: Page, account: Account, path = '/') {
  await page.goto(path)
  await page.getByLabel('E-mail').fill(account.email)
  await page.getByLabel('Mot de passe').fill(account.password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible()
}
