/**
 * Captures d'écran du README (docs/assets), générées avec les données simulées : `pnpm screenshots`.
 * Aucune donnée ni image réelle de TVmaze n'est utilisée.
 */
import type { Page } from '@playwright/test'
import { expect, signIn, test } from './fixtures.ts'

const output = (name: string) => `docs/assets/screenshot-${name}.png`

type StartingPoint = 'Je commence' | 'Je suis à jour' | { episode: string }

/** Ajoute une série depuis la recherche, en indiquant où on en est. */
async function follow(page: Page, name: string, start: StartingPoint) {
  await page.goto(`/recherche?q=${encodeURIComponent(name)}`)
  const card = page.getByRole('article', { name })
  await card.getByRole('button', { name: `Ajouter ${name}` }).click()
  if (typeof start === 'string') {
    await card.getByRole('button', { name: start }).click()
  } else {
    await card.getByRole('button', { name: "Choisir l'épisode" }).click()
    await card.getByRole('combobox', { name: 'Épisode' }).selectOption({ label: start.episode })
    await card.getByRole('button', { name: 'Valider' }).click()
  }
  await expect(card.getByText('Suivie')).toBeVisible()
}

/** Ouvre la page d'une série suivie et lui donne une note (et un coup de cœur). */
async function review(page: Page, name: string, stars: string, favorite = false) {
  await page.goto(`/recherche?q=${encodeURIComponent(name)}`)
  await page.getByRole('article', { name }).getByRole('link').click()
  const section = page.getByRole('region', { name: 'Mon avis' })
  await section.getByRole('radio', { name: stars }).click()
  await expect(section.getByRole('radio', { name: stars })).toHaveAttribute('aria-checked', 'true')
  if (favorite) {
    await section.getByRole('button', { name: 'Coup de cœur' }).click()
    await expect(section.getByRole('button', { name: 'Coup de cœur' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
}

/**
 * Bibliothèque de démonstration : une série à regarder (4,5 étoiles, coup de cœur), une à jour
 * avec un épisode à venir, une terminée et une arrêtée en cours de route.
 */
async function seedDemoLibrary(page: Page, account: Parameters<typeof signIn>[1]) {
  await signIn(page, account)
  await follow(page, 'Le Comptoir', { episode: 'S01E03 — Fermeture' })
  await follow(page, 'Voyage Céleste', 'Je suis à jour')
  await follow(page, 'Les Phares', 'Je suis à jour')
  await follow(page, 'Brume', { episode: 'S01E03 — Chapitre 3' })

  await review(page, 'Le Comptoir', '4,5 étoiles', true)
  await review(page, 'Les Phares', '4 étoiles')
  await review(page, 'Brume', '2,5 étoiles')
  await page.getByRole('button', { name: 'Arrêter cette série' }).click()
  await expect(page.getByRole('region', { name: 'Série arrêtée' })).toBeVisible()
}

/** Trie le profil par note, et attend la fin de l'animation du sélecteur avant la capture. */
async function sortByRating(page: Page) {
  const option = page
    .getByRole('group', { name: 'Trier par' })
    .getByRole('button', { name: 'Note' })
  await option.click()
  await expect(option).toHaveAttribute('aria-pressed', 'true')
  await page.waitForTimeout(400)
}

/** Attend qu'aucun message (toast) ne recouvre la capture. */
async function waitForToasts(page: Page) {
  await expect(page.getByRole('status').filter({ hasText: /ajoutée|arrêtée/ })).toHaveCount(0, {
    timeout: 8000,
  })
}

test('captures du README @screenshots', async ({ page, account }) => {
  await seedDemoLibrary(page, account)
  await waitForToasts(page)

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'À venir' })).toBeVisible()
  await page.screenshot({ path: output('library') })

  await page.goto('/recherche?q=o')
  await expect(page.getByRole('article').first()).toBeVisible()
  await page.screenshot({ path: output('search') })

  await page.goto('/')
  await page.getByRole('region', { name: 'À regarder' }).getByRole('link').first().click()
  await expect(page.getByRole('region', { name: 'Progression' })).toBeVisible()
  await page.screenshot({ path: output('show') })

  await page.getByRole('link', { name: 'Calendrier' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Calendrier' })).toBeVisible()
  await expect(page.locator('main time').first()).toBeVisible()
  await page.screenshot({ path: output('calendar') })

  await page.getByRole('link', { name: 'Profil' }).click()
  await sortByRating(page)
  // Cadre la capture sur la note moyenne et la liste, juste sous l'en-tête fixe (64 px).
  await page.getByText(/^Note moyenne/).evaluate((line) => {
    const view = line.ownerDocument.defaultView!
    view.scrollTo(0, line.getBoundingClientRect().top + view.scrollY - 64 - 4)
  })
  await expect(page.getByRole('list', { name: 'Séries' })).toBeVisible()
  await page.screenshot({ path: output('profile') })
})

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('captures bureau du README @screenshots', async ({ page, account }) => {
    await seedDemoLibrary(page, account)

    await page.goto('/recherche?q=comptoir')
    await page.getByRole('article', { name: 'Le Comptoir' }).getByRole('link').click()
    await expect(page.getByRole('region', { name: 'Mon avis' })).toBeVisible()
    await waitForToasts(page)
    await page.screenshot({ path: output('desktop-show') })

    await page.goto('/')
    await expect(page.getByRole('region', { name: 'À venir' })).toBeVisible()
    await page.getByText(/^Arrêtées/).click()
    await page.screenshot({ path: output('desktop-library') })

    await page.getByRole('link', { name: 'Profil' }).click()
    await sortByRating(page)
    await expect(page.getByRole('list', { name: 'Séries' })).toBeVisible()
    await page.screenshot({ path: output('desktop-profile') })
  })
})
