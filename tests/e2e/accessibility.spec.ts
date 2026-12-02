/**
 * Accessibilité (axe-core, règles WCAG 2.1 A et AA) de chaque écran, sur mobile et sur bureau :
 * contrastes, noms accessibles, structure. Un écran qui régresse fait échouer la CI.
 */
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, signIn, test } from './fixtures.ts'

/** Analyse la page et échoue avec la liste lisible des problèmes trouvés. */
async function expectAccessible(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const problems = violations.flatMap((violation) =>
    violation.nodes.map(
      (node) => `${violation.id} — ${node.target.join(' ')} — ${node.failureSummary ?? ''}`,
    ),
  )
  expect.soft(problems, `Accessibilité : ${screen}`).toEqual([])
}

/** Ajoute une série depuis la recherche. */
async function follow(page: Page, name: string, start: 'Je commence' | 'Je suis à jour') {
  await page.goto(`/recherche?q=${encodeURIComponent(name)}`)
  const card = page.getByRole('article', { name })
  await card.getByRole('button', { name: `Ajouter ${name}` }).click()
  await card.getByRole('button', { name: start }).click()
  await expect(card.getByText('Suivie')).toBeVisible()
}

function checkAllScreens() {
  test('tous les écrans respectent WCAG 2.1 AA', async ({ page, account }) => {
    // Connexion (déconnecté), y compris le formulaire « mot de passe oublié ».
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible()
    await expectAccessible(page, 'connexion')
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click()
    await expectAccessible(page, 'mot de passe oublié')

    // Bibliothèque avec une série de chaque état.
    await signIn(page, account)
    await expect(page.getByText('Ta bibliothèque est vide.')).toBeVisible()
    await expectAccessible(page, 'bibliothèque vide')
    await follow(page, 'Le Comptoir', 'Je commence')
    await follow(page, 'Voyage Céleste', 'Je suis à jour')
    await follow(page, 'Les Phares', 'Je suis à jour')
    await follow(page, 'Brume', 'Je commence')
    await expectAccessible(page, 'recherche')

    // Page série : avis, progression, série arrêtée.
    await page.getByRole('article', { name: 'Brume' }).getByRole('link').click()
    await page
      .getByRole('region', { name: 'Mon avis' })
      .getByRole('radio', { name: '3 étoiles' })
      .click()
    await expectAccessible(page, 'page série')
    await page.getByRole('button', { name: 'Arrêter cette série' }).click()
    await expect(page.getByRole('region', { name: 'Série arrêtée' })).toBeVisible()
    await expectAccessible(page, 'page série arrêtée')

    await page.getByRole('link', { name: 'Séries' }).click()
    await expect(page.getByRole('region', { name: 'À regarder' })).toBeVisible()
    await page.getByText(/^Terminées/).click()
    await page.getByText(/^Arrêtées/).click()
    await expectAccessible(page, 'bibliothèque')

    await page.getByRole('link', { name: 'Calendrier' }).click()
    await expect(page.locator('main time').first()).toBeVisible()
    await expectAccessible(page, 'calendrier')

    await page.getByRole('link', { name: 'Profil' }).click()
    await expect(page.getByRole('list', { name: 'Séries' })).toBeVisible()
    await expectAccessible(page, 'profil')
  })
}

test.describe('mobile', () => {
  checkAllScreens()
})

test.describe('bureau', () => {
  test.use({ viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false })
  checkAllScreens()
})
