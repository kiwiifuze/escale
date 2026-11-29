/**
 * Parcours des critères de réussite (spécification produit §11), avec un vrai compte
 * sur le Supabase local : ouvrir, se connecter, rechercher, ajouter, retrouver, indiquer son
 * épisode, revenir, voir le prochain épisode et sa sortie.
 */
import { expect, seedRows, signIn, test } from './fixtures.ts'
import { mockTvmaze, shows } from './tvmaze-mock.ts'

/** Heure attendue dans le fuseau des tests (Europe/Paris, heure d'été ou d'hiver). */
function parisTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

/** Libellé du jour attendu dans le calendrier, robuste à l'heure d'exécution (minuit, fuseau). */
function parisDayLabel(iso: string): string {
  const key = (date: Date) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(date)
  const days = Math.round(
    (Date.parse(key(new Date(iso))) - Date.parse(key(new Date()))) / 86_400_000,
  )
  if (days === 0) return "Aujourd'hui"
  if (days === 1) return 'Demain'
  const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long' })
  const label = weekday.format(new Date(iso))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

test('ajouter une série, suivre sa progression et la retrouver plus tard', async ({
  page,
  account,
}) => {
  // 1. Ouvrir Escale et se connecter : bibliothèque vide.
  await signIn(page, account)
  await expect(page.getByText('Ta bibliothèque est vide.')).toBeVisible()

  // 2. Rechercher une série.
  await page.getByRole('link', { name: 'Recherche' }).click()
  await page.getByRole('searchbox').fill('comptoir')
  const card = page.getByRole('article', { name: 'Le Comptoir' })
  await expect(card.getByText('2024 · Série · Chaîne Test')).toBeVisible()

  // 3. L'ajouter en indiquant où on en est : prochain épisode S01E03.
  await card.getByRole('button', { name: 'Ajouter Le Comptoir' }).click()
  await expect(card.getByRole('heading', { name: 'Où en es-tu ?' })).toBeVisible()
  await card.getByRole('button', { name: "Choisir l'épisode" }).click()
  await card
    .getByRole('combobox', { name: 'Épisode' })
    .selectOption({ label: 'S01E03 — Fermeture' })
  await card.getByRole('button', { name: 'Valider' }).click()
  await expect(page.getByText('Le Comptoir ajoutée à ta bibliothèque.')).toBeVisible()
  await expect(card.getByText('Suivie')).toBeVisible()

  // 4. La retrouver dans la bibliothèque, avec son prochain épisode.
  await page.getByRole('link', { name: 'Séries' }).click()
  const toWatch = page.getByRole('region', { name: 'À regarder' })
  const libraryCard = toWatch.getByRole('link', { name: 'Le Comptoir' })
  await expect(libraryCard.getByText('Saison 1 · Épisode 3 · 35 min')).toBeVisible()
  await expect(libraryCard.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')

  // 5. Indiquer son épisode actuel depuis la page série.
  await libraryCard.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Le Comptoir' })).toBeVisible()
  await page.getByRole('button', { name: 'Saison 1' }).click()
  await page.getByRole('button', { name: 'S01E03 vu' }).click()
  await expect(page.getByText('3 / 4 épisodes vus')).toBeVisible()

  // 5 bis. Donner son avis : 4,5 étoiles et coup de cœur.
  const review = page.getByRole('region', { name: 'Mon avis' })
  await review.getByRole('radio', { name: '4,5 étoiles' }).click()
  await expect(review.getByRole('radio', { name: '4,5 étoiles' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await review.getByRole('button', { name: 'Coup de cœur' }).click()
  await expect(review.getByRole('button', { name: 'Coup de cœur' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  // 6. Revenir plus tard : la session, la progression et l'avis sont conservés.
  await page.reload()
  const progress = page.getByRole('region', { name: 'Progression' })
  await expect(progress.getByText('3 / 4 épisodes vus')).toBeVisible()
  await expect(review.getByRole('radio', { name: '4,5 étoiles' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(review.getByRole('button', { name: 'Coup de cœur' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  // 7. Voir le prochain épisode.
  await expect(progress.getByText('S02E01 — Réouverture')).toBeVisible()
  await expect(progress.getByText('Nouvel épisode')).toBeVisible()

  // 8. Consulter quand il sort (en principe demain), dans le calendrier.
  const nextAirstamp = shows[0]!.episodes.find((episode) => episode.id === 900005)!.airstamp
  await page.getByRole('link', { name: 'Calendrier' }).click()
  const day = page.getByRole('region', { name: parisDayLabel(nextAirstamp) })
  await expect(day.getByText('Le Comptoir')).toBeVisible()
  await expect(day.getByText('S02E02 — La carte')).toBeVisible()
  await expect(day.locator('time')).toHaveText(parisTime(nextAirstamp))

  // L'avis apparaît aussi sur la carte de la bibliothèque.
  await page.getByRole('link', { name: 'Séries' }).click()
  await expect(
    page.getByRole('region', { name: 'À regarder' }).getByRole('img', {
      name: 'Coup de cœur, noté 4,5 sur 5',
    }),
  ).toBeVisible()

  // Le profil récapitule la série, sa progression et l'avis.
  await page.getByRole('link', { name: 'Profil' }).click()
  const stats = page.getByRole('region', { name: 'Statistiques' })
  await expect(stats.getByText('Séries suivies').locator('+ dd')).toHaveText('1')
  await expect(stats.getByText('Coups de cœur').locator('+ dd')).toHaveText('1')
  await page.getByRole('button', { name: 'Coups de cœur' }).click()
  const profileRow = page.getByRole('list', { name: 'Séries' }).getByRole('link', {
    name: 'Le Comptoir',
  })
  await expect(profileRow.getByText('3 / 4')).toBeVisible()
})

test('la bibliothèque du compte se retrouve sur un autre appareil', async ({
  page,
  account,
  browser,
}) => {
  await signIn(page, account, '/recherche?q=voyage')
  const card = page.getByRole('article', { name: 'Voyage Céleste' })
  await card.getByRole('button', { name: 'Ajouter Voyage Céleste' }).click()
  await card.getByRole('button', { name: 'Je suis à jour' }).click()
  await expect(card.getByText('Suivie')).toBeVisible()

  // Un « autre appareil » : nouveau contexte de navigateur, sans aucune donnée locale.
  const otherDevice = await browser.newContext()
  const otherPage = await otherDevice.newPage()
  await mockTvmaze(otherPage)
  await signIn(otherPage, account)

  const upcoming = otherPage.getByRole('region', { name: 'À venir' })
  await expect(upcoming.getByRole('link', { name: 'Voyage Céleste' })).toContainText(
    'Saison 1 · Épisode 3',
  )
  await expect(otherPage.getByText("Rien à regarder pour l'instant : tu es à jour.")).toBeVisible()
  await otherDevice.close()
})

test('hors ligne : lecture possible, modifications refusées proprement', async ({
  page,
  context,
  account,
}) => {
  await signIn(page, account, '/recherche?q=voyage')
  const card = page.getByRole('article', { name: 'Voyage Céleste' })
  await card.getByRole('button', { name: 'Ajouter Voyage Céleste' }).click()
  await card.getByRole('button', { name: 'Je commence' }).click()
  await expect(card.getByText('Suivie')).toBeVisible()

  await context.setOffline(true)
  await page.getByRole('link', { name: 'Séries' }).click()
  await expect(page.getByText('Hors ligne — tes séries restent disponibles.')).toBeVisible()

  const libraryCard = page
    .getByRole('region', { name: 'À regarder' })
    .getByRole('link', { name: 'Voyage Céleste' })
  await libraryCard.click()
  await page.getByRole('button', { name: 'S01E01 vu' }).click()
  await expect(page.getByText('Connexion requise pour modifier ta bibliothèque.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'S01E01 vu' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  await context.setOffline(false)
  await expect(page.getByText('Hors ligne')).toBeHidden()
  await page.getByRole('button', { name: 'S01E01 vu' }).click()
  await expect(page.getByRole('button', { name: 'S01E01 vu' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('retirer une série demande une confirmation', async ({ page, account }) => {
  await signIn(page, account, '/recherche?q=comptoir')
  const card = page.getByRole('article', { name: 'Le Comptoir' })
  await card.getByRole('button', { name: 'Ajouter Le Comptoir' }).click()
  await card.getByRole('button', { name: 'Je commence' }).click()
  await expect(card.getByText('Suivie')).toBeVisible()

  await card.getByRole('link').click()
  await page.getByRole('button', { name: 'Retirer de ma bibliothèque' }).click()
  await expect(page.getByText(/Ta progression sur cette série sera perdue/)).toBeVisible()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()

  await expect(page.getByText('Le Comptoir retirée de ta bibliothèque.')).toBeVisible()
  await page.getByRole('link', { name: 'Séries' }).click()
  await expect(page.getByText('Ta bibliothèque est vide.')).toBeVisible()
})

test('arrêter une série qui ne plaît plus, la retrouver arrêtée ailleurs, puis la reprendre', async ({
  page,
  account,
  browser,
}) => {
  await signIn(page, account, '/recherche?q=comptoir')
  const card = page.getByRole('article', { name: 'Le Comptoir' })
  await card.getByRole('button', { name: 'Ajouter Le Comptoir' }).click()
  await card.getByRole('button', { name: 'Je commence' }).click()
  await expect(card.getByText('Suivie')).toBeVisible()

  await card.getByRole('link').click()
  await page.getByRole('button', { name: 'S01E01 vu' }).click()
  await page.getByRole('button', { name: 'Arrêter cette série' }).click()
  await expect(page.getByRole('region', { name: 'Série arrêtée' })).toBeVisible()

  // Sur un autre appareil : la série est arrêtée, hors de « À regarder », progression conservée.
  const otherDevice = await browser.newContext()
  const otherPage = await otherDevice.newPage()
  await mockTvmaze(otherPage)
  await signIn(otherPage, account)
  await expect(otherPage.getByRole('region', { name: 'À regarder' })).not.toContainText(
    'Le Comptoir',
  )
  await otherPage.getByText('Arrêtées (1)').click()
  const stopped = otherPage.getByRole('link', { name: /Le Comptoir/ })
  await expect(stopped).toContainText('1 / 4 épisodes vus')

  // La reprendre : elle revient dans « À regarder ».
  await stopped.click()
  await otherPage
    .getByRole('region', { name: 'Série arrêtée' })
    .getByRole('button', { name: 'Reprendre la série' })
    .click()
  await expect(otherPage.getByText('Le Comptoir reprise.')).toBeVisible()
  await otherPage.getByRole('link', { name: 'Séries' }).click()
  await expect(
    otherPage
      .getByRole('region', { name: 'À regarder' })
      .getByRole('link', { name: 'Le Comptoir' }),
  ).toBeVisible()
  await otherDevice.close()
})

test('connexion refusée avec un mauvais mot de passe, puis déconnexion', async ({
  page,
  account,
}) => {
  await page.goto('/')
  await page.getByLabel('E-mail').fill(account.email)
  await page.getByLabel('Mot de passe').fill('Mauvais12345')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect.')

  await signIn(page, account)
  await page.getByRole('link', { name: 'Profil' }).click()
  await expect(page.getByText(account.email)).toBeVisible()
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()

  // La session ne survit pas à un rechargement.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible()
})

test('plus de 1 000 épisodes vus : toute la progression revient à la connexion', async ({
  page,
  account,
}) => {
  // Régression du 2026-11-29 : Supabase renvoie au plus 1 000 lignes par lecture. Sans lecture
  // paginée, les épisodes au-delà manquaient sur l'appareil (et les réenregistrer échouait).
  // 1 200 épisodes fictifs aux identifiants bas, puis les 3 premiers vrais épisodes du Comptoir
  // (identifiants 900001 à 900003), qui arrivent donc après la première page de lecture.
  await seedRows('user_shows', [{ user_id: account.id, show_id: 1001 }])
  const filler = Array.from({ length: 1200 }, (_, index) => index + 1)
  await seedRows(
    'watched_episodes',
    [...filler, 900001, 900002, 900003].map((episodeId) => ({
      user_id: account.id,
      episode_id: episodeId,
      show_id: 1001,
    })),
  )

  await signIn(page, account)

  // Saison 1 entièrement vue : le prochain épisode est S02E01, pas S01E01.
  const card = page
    .getByRole('region', { name: 'À regarder' })
    .getByRole('link', { name: 'Le Comptoir' })
  await expect(card.getByText('Saison 2 · Épisode 1 · 40 min')).toBeVisible()

  // Réenregistrer un épisode déjà vu en base fonctionne (plus de faux « session expirée »).
  await card.click()
  await page.getByRole('button', { name: 'Saison 2' }).click()
  await page.getByRole('button', { name: 'S02E01 vu' }).click()
  await expect(page.getByRole('button', { name: 'S02E01 vu' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByText(/session a expiré/)).toHaveCount(0)
})
