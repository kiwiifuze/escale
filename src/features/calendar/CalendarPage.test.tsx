import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { makeEpisode, makeShow } from '../../test/factories'
import { clearDatabase, daysFromNow, seedShow } from '../../test/seed'

vi.mock('../../data/tvmaze/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/tvmaze/client')>()
  return { ...actual, tvmaze: { searchShows: vi.fn(), getShowWithEpisodes: vi.fn() } }
})

function renderCalendar() {
  render(
    <MemoryRouter initialEntries={['/calendrier']}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(async () => {
  vi.resetAllMocks()
  await clearDatabase()
})

describe('Calendrier', () => {
  it('invite à ajouter des séries quand la bibliothèque est vide', async () => {
    renderCalendar()
    expect(await screen.findByText(/Ajoute des séries pour voir/)).toBeInTheDocument()
  })

  it('signale l’absence de sortie annoncée', async () => {
    await seedShow(makeShow({ id: 1 }), [
      makeEpisode({ id: 1, showId: 1, airstamp: daysFromNow(-10) }),
    ])
    renderCalendar()
    expect(await screen.findByText(/Aucune sortie annoncée/)).toBeInTheDocument()
  })

  it('liste les prochaines sorties par jour, avec l’heure', async () => {
    await seedShow(makeShow({ id: 1, name: 'The Last Of Us' }), [
      makeEpisode({
        id: 31,
        showId: 1,
        season: 3,
        number: 1,
        name: 'Retour',
        airstamp: daysFromNow(1),
      }),
    ])
    await seedShow(makeShow({ id: 2, name: 'The Bear' }), [
      makeEpisode({ id: 51, showId: 2, season: 5, number: 1, airstamp: daysFromNow(10) }),
    ])
    renderCalendar()

    const tomorrow = await screen.findByRole('region', { name: 'Demain' })
    const row = within(tomorrow).getByRole('link')
    expect(row).toHaveAttribute('href', '/series/1')
    expect(within(row).getByText('S03E01 — Retour')).toBeInTheDocument()
    expect(row.querySelector('time')).toBeInTheDocument()

    // Deux jours distincts, dans l'ordre chronologique.
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings[0]).toBe('Demain')
    expect(headings).toHaveLength(2)
  })
})
