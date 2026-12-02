import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { makeEpisode, makeShow } from '../../test/factories'
import { TEST_USER } from '../../test/fakes'
import { daysFromNow, seedShow } from '../../test/seed'

vi.mock('../../data/tvmaze/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/tvmaze/client')>()
  return { ...actual, tvmaze: { searchShows: vi.fn(), getShowWithEpisodes: vi.fn() } }
})

/** Titre de la série affichée dans une ligne de la liste. */
const showName = (link: HTMLElement) => link.querySelector('.font-semibold')?.textContent

function renderProfile() {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/profil']}>
      <App />
    </MemoryRouter>,
  )
  return user
}

async function seedLibrary() {
  // Terminée, coup de cœur, 5 étoiles : 2 × 50 min vus.
  await seedShow(
    makeShow({ id: 1, name: 'Dark', status: 'ended' }),
    [
      makeEpisode({ id: 11, showId: 1, number: 1, runtime: 50, airstamp: daysFromNow(-900) }),
      makeEpisode({ id: 12, showId: 1, number: 2, runtime: 50, airstamp: daysFromNow(-893) }),
    ],
    { watched: [11, 12], rating: 5, favorite: true },
  )
  // En cours : 1 épisode de 30 min vu sur 2, 3 étoiles.
  await seedShow(
    makeShow({ id: 2, name: 'The Bear' }),
    [
      makeEpisode({ id: 21, showId: 2, number: 1, runtime: 30, airstamp: daysFromNow(-20) }),
      makeEpisode({ id: 22, showId: 2, number: 2, runtime: 30, airstamp: daysFromNow(-13) }),
    ],
    { watched: [21], rating: 3 },
  )
}

describe('Profil', () => {
  it('affiche le compte et les statistiques', async () => {
    await seedLibrary()
    renderProfile()

    expect(await screen.findByText(TEST_USER.email!)).toBeInTheDocument()
    const stats = await screen.findByRole('region', { name: 'Statistiques' })
    const value = (label: string) => within(stats).getByText(label).nextElementSibling?.textContent

    expect(value('Séries suivies')).toBe('2')
    expect(value('Épisodes vus')).toBe('3')
    expect(value('Temps de visionnage')).toBe('2 h 10')
    expect(value('Coups de cœur')).toBe('1')
    expect(within(stats).getByText(/Note moyenne 4 \/ 5/)).toHaveTextContent('sur 2 séries notées')
  })

  it('liste toutes les séries avec progression et avis, et filtre', async () => {
    await seedLibrary()
    const user = renderProfile()

    const list = await screen.findByRole('list', { name: 'Séries' })
    const bear = within(list).getByRole('link', { name: /^The Bear/ })
    expect(within(bear).getByText('Saison 1 · Épisode 2 · 30 min')).toBeInTheDocument()
    expect(within(bear).getByText('1 / 2')).toBeInTheDocument()
    expect(within(bear).getByRole('img', { name: 'noté 3 sur 5' })).toBeInTheDocument()
    const dark = within(list).getByRole('link', { name: /^Dark/ })
    expect(within(dark).getByText('Terminée')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'En cours' }))
    expect(
      within(screen.getByRole('list', { name: 'Séries' }))
        .getAllByRole('link')
        .map(showName),
    ).toEqual(['The Bear'])

    await user.click(screen.getByRole('button', { name: 'Coups de cœur' }))
    expect(screen.getByRole('button', { name: 'Coups de cœur' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      within(screen.getByRole('list', { name: 'Séries' }))
        .getAllByRole('link')
        .map(showName),
    ).toEqual(['Dark'])
  })

  it('affiche un message adapté quand un filtre est vide', async () => {
    const user = renderProfile()

    expect(await screen.findByText(/Aucune série suivie pour l’instant/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajoute une série' })).toHaveAttribute(
      'href',
      '/recherche',
    )

    await user.click(screen.getByRole('button', { name: 'Terminées' }))
    expect(screen.getByText('Aucune série terminée pour l’instant.')).toBeInTheDocument()
  })
})

describe('Profil : séries arrêtées', () => {
  it('filtre les séries arrêtées et les distingue des séries en cours', async () => {
    await seedLibrary()
    await seedShow(
      makeShow({ id: 3, name: 'Lost' }),
      [
        makeEpisode({ id: 31, showId: 3, number: 1, airstamp: daysFromNow(-900) }),
        makeEpisode({ id: 32, showId: 3, number: 2, airstamp: daysFromNow(-893) }),
      ],
      { watched: [31], stopped: true },
    )
    const user = renderProfile()

    const list = await screen.findByRole('list', { name: 'Séries' })
    expect(
      within(within(list).getByRole('link', { name: /^Lost/ })).getByText('Arrêtée'),
    ).toBeInTheDocument()

    const names = () =>
      within(screen.getByRole('list', { name: 'Séries' }))
        .getAllByRole('link')
        .map(showName)

    await user.click(screen.getByRole('button', { name: 'En cours' }))
    expect(names()).toEqual(['The Bear'])
    await user.click(screen.getByRole('button', { name: 'Arrêtées' }))
    expect(names()).toEqual(['Lost'])
  })
})

describe('Profil : tri', () => {
  it('trie « Mes séries » par nom, date de sortie ou note', async () => {
    await seedLibrary()
    // Une troisième série, plus récente, notée 4,5.
    await seedShow(
      makeShow({ id: 3, name: 'Arcane' }),
      [makeEpisode({ id: 31, showId: 3, number: 1, airstamp: daysFromNow(-5) })],
      { rating: 4.5 },
    )
    const user = renderProfile()
    const order = () =>
      within(screen.getByRole('list', { name: 'Séries' }))
        .getAllByRole('link')
        .map(showName)

    await screen.findByRole('list', { name: 'Séries' })
    expect(order()).toEqual(['Arcane', 'Dark', 'The Bear'])

    await user.click(
      within(screen.getByRole('group', { name: 'Trier par' })).getByRole('button', {
        name: 'Date de sortie',
      }),
    )
    expect(order()).toEqual(['Arcane', 'The Bear', 'Dark'])

    await user.click(
      within(screen.getByRole('group', { name: 'Trier par' })).getByRole('button', {
        name: 'Note',
      }),
    )
    expect(order()).toEqual(['Dark', 'Arcane', 'The Bear'])

    // Le tri s'applique aussi dans un filtre.
    await user.click(screen.getByRole('button', { name: 'En cours' }))
    expect(order()).toEqual(['Arcane', 'The Bear'])
  })
})
