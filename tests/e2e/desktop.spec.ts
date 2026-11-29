/**
 * Interface web bureau (1440 × 900) : barre latérale, grilles sur plusieurs colonnes,
 * page série en deux colonnes. Les parcours fonctionnels sont couverts par journey.spec.ts (mobile).
 */
import { expect, signIn, test } from './fixtures.ts'

test('barre latérale, résultats en grille et page série en deux colonnes', async ({
  page,
  account,
}) => {
  await signIn(page, account, '/recherche?q=e')

  // Barre latérale à la place de l'en-tête et de la navigation du bas.
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav.getByRole('link')).toHaveText(['Séries', 'Recherche', 'Calendrier', 'Profil'])
  await expect(page.getByRole('banner')).toHaveCount(0)
  const navBox = (await nav.boundingBox())!
  expect(navBox.x).toBe(0)
  expect(navBox.height).toBeGreaterThan(800)

  // Résultats de recherche sur deux colonnes.
  const first = (await page.getByRole('article', { name: 'Le Comptoir' }).boundingBox())!
  const second = (await page.getByRole('article', { name: 'Voyage Céleste' }).boundingBox())!
  expect(Math.abs(first.y - second.y)).toBeLessThan(2)
  expect(second.x).toBeGreaterThan(first.x + first.width)

  // Page série : informations à gauche, épisodes à droite.
  await page
    .getByRole('article', { name: 'Le Comptoir' })
    .getByRole('button', { name: 'Ajouter Le Comptoir' })
    .click()
  await page.getByRole('button', { name: 'Je commence' }).click()
  await page.getByRole('article', { name: 'Le Comptoir' }).getByRole('link').click()

  const title = (await page.getByRole('heading', { level: 1, name: 'Le Comptoir' }).boundingBox())!
  const episodes = (await page.getByRole('heading', { level: 2, name: 'Saisons' }).boundingBox())!
  expect(episodes.x).toBeGreaterThan(title.x + 300)
  expect(episodes.y).toBeLessThan(title.y + 100)

  // La colonne de gauche reste visible en faisant défiler les épisodes.
  await page.mouse.wheel(0, 2000)
  await expect(page.getByRole('region', { name: 'Mon avis' })).toBeInViewport()
})
