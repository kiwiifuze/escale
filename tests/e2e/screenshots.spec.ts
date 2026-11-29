/**
 * Captures d'écran du README (docs/assets), générées avec les données simulées : `pnpm screenshots`.
 * Aucune donnée ni image réelle de TVmaze n'est utilisée.
 */
import { expect, signIn, test } from './fixtures.ts'

const output = (name: string) => `docs/assets/screenshot-${name}.png`

test('captures du README @screenshots', async ({ page, account }) => {
  // Deux séries suivies : une à regarder, une à jour avec un épisode à venir.
  await signIn(page, account, '/recherche?q=comptoir')
  await page.getByRole('button', { name: 'Ajouter Le Comptoir' }).click()
  await page.getByRole('button', { name: "Choisir l'épisode" }).click()
  await page
    .getByRole('combobox', { name: 'Épisode' })
    .selectOption({ label: 'S01E03 — Fermeture' })
  await page.getByRole('button', { name: 'Valider' }).click()
  await expect(page.getByText('Suivie')).toBeVisible()

  await page.goto('/recherche?q=voyage')
  await page.getByRole('button', { name: 'Ajouter Voyage Céleste' }).click()
  await page.getByRole('button', { name: 'Je suis à jour' }).click()
  await expect(page.getByText('Suivie')).toBeVisible()

  // Un avis sur Le Comptoir : 4 étoiles et coup de cœur.
  await page.goto('/')
  await page.getByRole('region', { name: 'À regarder' }).getByRole('link').first().click()
  const review = page.getByRole('region', { name: 'Mon avis' })
  await review.getByRole('radio', { name: '4 étoiles' }).click()
  await expect(review.getByRole('radio', { name: '4 étoiles' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await review.getByRole('button', { name: 'Coup de cœur' }).click()
  await expect(review.getByRole('button', { name: 'Coup de cœur' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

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
  await expect(page.getByRole('list', { name: 'Séries' })).toBeVisible()
  await page.screenshot({ path: output('profile') })
})

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })

  test('captures bureau du README @screenshots', async ({ page, account }) => {
    await signIn(page, account, '/recherche?q=comptoir')
    await page.getByRole('button', { name: 'Ajouter Le Comptoir' }).click()
    await page.getByRole('button', { name: "Choisir l'épisode" }).click()
    await page
      .getByRole('combobox', { name: 'Épisode' })
      .selectOption({ label: 'S01E03 — Fermeture' })
    await page.getByRole('button', { name: 'Valider' }).click()
    await expect(page.getByText('Suivie')).toBeVisible()

    await page.getByRole('article', { name: 'Le Comptoir' }).getByRole('link').click()
    const review = page.getByRole('region', { name: 'Mon avis' })
    await review.getByRole('radio', { name: '4 étoiles' }).click()
    await expect(review.getByRole('radio', { name: '4 étoiles' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    // Attendre la disparition du message « ajoutée à ta bibliothèque » avant la capture.
    await expect(page.getByText('Le Comptoir ajoutée à ta bibliothèque.')).toBeHidden({
      timeout: 6000,
    })
    await page.screenshot({ path: output('desktop-show') })

    await page.goto('/recherche?q=voyage')
    await page.getByRole('button', { name: 'Ajouter Voyage Céleste' }).click()
    await page.getByRole('button', { name: 'Je suis à jour' }).click()
    await expect(page.getByText('Suivie')).toBeVisible()

    await page.goto('/')
    await expect(page.getByRole('region', { name: 'À venir' })).toBeVisible()
    await page.screenshot({ path: output('desktop-library') })
  })
})
