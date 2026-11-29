import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeAuth, fakeRemote, TEST_PASSWORD, TEST_USER } from '../test/fakes'
import { makeShow } from '../test/factories'
import { db } from '../data/db'
import { App } from './App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App (connecté)', () => {
  it('ouvre la bibliothèque par défaut', async () => {
    renderAt('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Mes séries' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Séries' })).toHaveAttribute('aria-current', 'page')
  })

  it('navigue vers les trois destinations et le profil', async () => {
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('link', { name: 'Recherche' }))
    expect(screen.getByRole('heading', { name: 'Rechercher une série' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Calendrier' }))
    expect(screen.getByRole('heading', { name: 'Calendrier' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Calendrier' })).toHaveAttribute('aria-current', 'page')

    await user.click(screen.getByRole('link', { name: 'Profil' }))
    expect(screen.getByRole('heading', { name: 'Profil' })).toBeInTheDocument()
    expect(screen.getByText(TEST_USER.email!)).toBeInTheDocument()
  })

  it('redirige une URL inconnue vers la bibliothèque', async () => {
    renderAt('/nimporte-quoi')
    expect(await screen.findByRole('heading', { name: 'Mes séries' })).toBeInTheDocument()
  })
})

describe('Interface bureau', () => {
  function emulateScreen(desktop: boolean) {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: desktop,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('remplace l’en-tête et la navigation du bas par une barre latérale', async () => {
    emulateScreen(true)
    const user = userEvent.setup()
    renderAt('/')

    const nav = await screen.findByRole('navigation', { name: 'Navigation principale' })
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Séries', 'Recherche', 'Calendrier', 'Profil'])
    expect(screen.getAllByRole('navigation')).toHaveLength(1)
    expect(screen.queryByRole('banner')).not.toBeInTheDocument()

    await user.click(within(nav).getByRole('link', { name: 'Profil' }))
    expect(screen.getByRole('heading', { name: 'Profil' })).toBeInTheDocument()
  })

  it('garde l’interface mobile sur petit écran', async () => {
    emulateScreen(false)
    renderAt('/')

    expect(await screen.findByRole('banner')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' })
    expect(within(nav).getAllByRole('link')).toHaveLength(3)
  })
})

describe('Connexion', () => {
  it('affiche la connexion sans session, refuse un mauvais mot de passe, puis connecte', async () => {
    fakeAuth.reset({ signedIn: false })
    const user = userEvent.setup()
    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('E-mail'), TEST_USER.email!)
    await user.type(screen.getByLabelText('Mot de passe'), 'mauvais')
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou mot de passe incorrect.')

    await user.clear(screen.getByLabelText('Mot de passe'))
    await user.type(screen.getByLabelText('Mot de passe'), TEST_PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Se connecter' }))
    expect(await screen.findByRole('heading', { name: 'Mes séries' })).toBeInTheDocument()
  })

  it('« Mot de passe oublié » envoie le lien et confirme sans révéler si le compte existe', async () => {
    fakeAuth.reset({ signedIn: false })
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('button', { name: 'Mot de passe oublié ?' }))
    await user.type(screen.getByLabelText('E-mail'), 'moi@escale.test')
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }))

    expect(await screen.findByText(/Si un compte existe pour moi@escale.test/)).toBeInTheDocument()
    expect(fakeAuth.resetRequests).toEqual(['moi@escale.test'])
  })

  it('le lien de réinitialisation mène au choix d’un nouveau mot de passe', async () => {
    const user = userEvent.setup()
    renderAt('/')
    await screen.findByRole('heading', { name: 'Mes séries' })

    fakeAuth.startRecovery()
    expect(await screen.findByRole('heading', { name: 'Nouveau mot de passe' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'Nouveau12345')
    await user.type(screen.getByLabelText('Confirmation'), 'Autre12345')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ne correspondent pas')

    await user.clear(screen.getByLabelText('Confirmation'))
    await user.type(screen.getByLabelText('Confirmation'), 'Nouveau12345')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByRole('heading', { name: 'Mes séries' })).toBeInTheDocument()
    expect(fakeAuth.updatedPasswords).toEqual(['Nouveau12345'])
  })

  it('ouvrir le lien de réinitialisation demande le nouveau mot de passe avant tout', async () => {
    // Le lien Supabase ramène sur l'application avec « type=recovery » dans l'URL,
    // et une session déjà valide : elle ne doit pas ouvrir directement la bibliothèque.
    window.location.hash = '#access_token=x&type=recovery'
    try {
      renderAt('/')
      expect(
        await screen.findByRole('heading', { name: 'Nouveau mot de passe' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Mes séries' })).not.toBeInTheDocument()
    } finally {
      window.location.hash = ''
    }
  })

  it('la déconnexion efface la bibliothèque de l’appareil et revient à la connexion', async () => {
    fakeRemote.shows.set(1, {
      showId: 1,
      addedAt: new Date().toISOString(),
      rating: null,
      favorite: false,
      stoppedAt: null,
    })
    await db.shows.put({ ...makeShow({ id: 1 }), syncedAt: new Date().toISOString() })
    const user = userEvent.setup()
    renderAt('/profil')

    await user.click(await screen.findByRole('button', { name: 'Se déconnecter' }))

    expect(await screen.findByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
    expect(await db.library.count()).toBe(0)
  })
})

describe('Correctifs mobiles', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('« Mot de passe oublié » est une étape d’historique : « Retour » revient à la connexion', async () => {
    fakeAuth.reset({ signedIn: false })
    const user = userEvent.setup()
    renderAt('/')

    await user.click(await screen.findByRole('button', { name: 'Mot de passe oublié ?' }))
    expect(screen.getByRole('heading', { name: 'Mot de passe oublié' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByRole('heading', { name: 'Connexion' })).toBeInTheDocument()
  })

  it('sur écran tactile, la navigation du bas disparaît pendant la saisie', async () => {
    // Écran tactile (pointer: coarse), interface mobile.
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: query.includes('coarse'),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    )
    const user = userEvent.setup()
    renderAt('/recherche')

    const search = await screen.findByRole('searchbox')
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument()

    await user.click(search)
    expect(
      screen.queryByRole('navigation', { name: 'Navigation principale' }),
    ).not.toBeInTheDocument()

    await user.click(screen.getByRole('heading', { name: 'Rechercher une série' }))
    search.blur()
    expect(
      await screen.findByRole('navigation', { name: 'Navigation principale' }),
    ).toBeInTheDocument()
  })
})
