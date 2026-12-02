import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { tvmaze } from '../../data/tvmaze/client'
import { makeEpisode, makeShow } from '../../test/factories'
import { clearDatabase, daysFromNow, seedShow } from '../../test/seed'

vi.mock('../../data/tvmaze/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/tvmaze/client')>()
  return { ...actual, tvmaze: { searchShows: vi.fn(), getShowWithEpisodes: vi.fn() } }
})

function renderLibrary() {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
  return user
}

afterEach(async () => {
  vi.resetAllMocks()
  await clearDatabase()
})

describe('Bibliothèque', () => {
  it('invite à ajouter une série quand elle est vide', async () => {
    renderLibrary()
    expect(await screen.findByText(/Ta bibliothèque est vide/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ajoute une série' })).toHaveAttribute(
      'href',
      '/recherche',
    )
  })

  it('range les séries dans À regarder, À venir, À jour et Terminées', async () => {
    // Nouvel épisode sorti hier, saison 2 à venir.
    await seedShow(
      makeShow({ id: 1, name: 'The Bear' }),
      [
        makeEpisode({ id: 11, showId: 1, season: 4, number: 4, airstamp: daysFromNow(-30) }),
        makeEpisode({
          id: 12,
          showId: 1,
          season: 4,
          number: 5,
          runtime: 51,
          airstamp: daysFromNow(-1),
        }),
      ],
      { watched: [11] },
    )
    // À jour, prochain épisode dans 3 jours.
    await seedShow(
      makeShow({ id: 2, name: 'The Last Of Us' }),
      [
        makeEpisode({ id: 21, showId: 2, season: 2, number: 7, airstamp: daysFromNow(-60) }),
        makeEpisode({ id: 31, showId: 2, season: 3, number: 1, airstamp: daysFromNow(3) }),
      ],
      { watched: [21] },
    )
    // À jour, sans date connue.
    await seedShow(
      makeShow({ id: 3, name: 'Severance' }),
      [makeEpisode({ id: 41, showId: 3, airstamp: daysFromNow(-90) })],
      { watched: [41], rating: 5, favorite: true },
    )
    // Terminée.
    await seedShow(
      makeShow({ id: 4, name: 'Dark', status: 'ended' }),
      [makeEpisode({ id: 51, showId: 4, airstamp: daysFromNow(-900) })],
      { watched: [51] },
    )

    renderLibrary()

    const toWatch = await screen.findByRole('region', { name: 'À regarder' })
    const bear = within(toWatch).getByRole('link', { name: /^The Bear/ })
    expect(within(bear).getByText('Saison 4 · Épisode 5 · 51 min')).toBeInTheDocument()
    expect(within(bear).getByText('Nouvel épisode')).toBeInTheDocument()
    expect(within(bear).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')

    const upcoming = screen.getByRole('region', { name: 'À venir' })
    const lastOfUs = within(upcoming).getByRole('link', { name: /^The Last Of Us/ })
    expect(within(lastOfUs).getByText(/Saison 3 · Épisode 1/)).toBeInTheDocument()
    expect(lastOfUs.querySelector('time')).toHaveAttribute('dateTime')

    const upToDate = screen.getByRole('region', { name: 'À jour' })
    expect(within(upToDate).getByText('Severance')).toBeInTheDocument()
    expect(
      within(upToDate).getByRole('img', { name: 'Coup de cœur, noté 5 sur 5' }),
    ).toBeInTheDocument()

    expect(screen.getByText('Terminées (1)')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'À regarder' })).not.toHaveTextContent('Dark')
    expect(vi.mocked(tvmaze.getShowWithEpisodes)).not.toHaveBeenCalled()
  })

  it('sort les séries arrêtées de « À regarder » et les range dans « Arrêtées »', async () => {
    await seedShow(
      makeShow({ id: 5, name: 'Lost' }),
      [
        makeEpisode({ id: 61, showId: 5, number: 1, airstamp: daysFromNow(-900) }),
        makeEpisode({ id: 62, showId: 5, number: 2, airstamp: daysFromNow(-893) }),
        makeEpisode({ id: 63, showId: 5, number: 3, airstamp: daysFromNow(-886) }),
      ],
      { watched: [61], stopped: true },
    )

    renderLibrary()

    expect(await screen.findByText('Arrêtées (1)')).toBeInTheDocument()
    const lost = screen.getByRole('link', { name: /Lost/ })
    expect(lost).toHaveTextContent('1 / 3 épisodes vus')
    expect(screen.getByRole('region', { name: 'À regarder' })).not.toHaveTextContent('Lost')
  })

  it('ouvre la page série au clic sur une carte', async () => {
    await seedShow(makeShow({ id: 1, name: 'The Bear' }), [
      makeEpisode({ id: 11, showId: 1, airstamp: daysFromNow(-30) }),
    ])
    const user = renderLibrary()

    await user.click(await screen.findByRole('link', { name: /^The Bear/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'The Bear' })).toBeInTheDocument()
  })
})
