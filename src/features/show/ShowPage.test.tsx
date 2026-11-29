import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { tvmaze, TvmazeError } from '../../data/tvmaze/client'
import { makeEpisode, makeShow } from '../../test/factories'
import { fakeRemote } from '../../test/fakes'
import { clearDatabase, daysFromNow, seedShow } from '../../test/seed'

vi.mock('../../data/tvmaze/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/tvmaze/client')>()
  return { ...actual, tvmaze: { searchShows: vi.fn(), getShowWithEpisodes: vi.fn() } }
})

const show = makeShow({ id: 1, name: 'The Bear', year: 2022, network: 'FX' })
const episodes = [
  makeEpisode({
    id: 11,
    showId: 1,
    season: 1,
    number: 1,
    name: 'System',
    airstamp: daysFromNow(-400),
  }),
  makeEpisode({
    id: 12,
    showId: 1,
    season: 1,
    number: 2,
    name: 'Hands',
    airstamp: daysFromNow(-400),
  }),
  makeEpisode({
    id: 21,
    showId: 1,
    season: 2,
    number: 1,
    name: 'Beef',
    airstamp: daysFromNow(-30),
  }),
  makeEpisode({ id: 22, showId: 1, season: 2, number: 2, name: 'Pasta', airstamp: daysFromNow(5) }),
]

function renderShow(id = 1) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[`/series/${id}`]}>
      <App />
    </MemoryRouter>,
  )
  return user
}

afterEach(async () => {
  vi.resetAllMocks()
  await clearDatabase()
})

describe('Page série suivie', () => {
  it('affiche informations, progression et prochain épisode', async () => {
    await seedShow(show, episodes, { watched: [11, 12] })
    renderShow()

    expect(await screen.findByRole('heading', { level: 1, name: 'The Bear' })).toBeInTheDocument()
    expect(screen.getByText('2022 · Série · FX · En diffusion')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Voir sur TVmaze/ })).toHaveAttribute(
      'href',
      show.sourceUrl,
    )

    const progress = await screen.findByRole('region', { name: 'Progression' })
    expect(within(progress).getByText('2 / 3 épisodes vus')).toBeInTheDocument()
    expect(within(progress).getByText('S02E01 — Beef')).toBeInTheDocument()
    expect(within(progress).getByText(/S02E02/)).toBeInTheDocument()
  })

  it('ouvre la saison du prochain épisode et permet de changer de saison', async () => {
    await seedShow(show, episodes, { watched: [11, 12] })
    const user = renderShow()

    const list = await screen.findByRole('list', { name: 'Épisodes de la saison 2' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Saison 1' }))
    expect(screen.getByRole('list', { name: 'Épisodes de la saison 1' })).toHaveTextContent(
      'System',
    )
  })

  it('marque un épisode vu puis non vu', async () => {
    await seedShow(show, episodes, { watched: [11, 12] })
    const user = renderShow()

    const toggle = await screen.findByRole('button', { name: 'S02E01 vu' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    // Un épisode pas encore sorti ne peut pas être marqué.
    expect(screen.queryByRole('button', { name: 'S02E02 vu' })).not.toBeInTheDocument()

    await user.click(toggle)
    expect(await screen.findByText('3 / 3 épisodes vus')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(await db.watched.get(21)).toBeDefined()

    await user.click(toggle)
    expect(await screen.findByText('2 / 3 épisodes vus')).toBeInTheDocument()
  })

  it('retire la série après confirmation', async () => {
    await seedShow(show, episodes, { watched: [11] })
    vi.mocked(tvmaze.getShowWithEpisodes).mockResolvedValue({ show, episodes })
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Retirer de ma bibliothèque' }))
    expect(screen.getByText(/Ta progression sur cette série sera perdue/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retirer' }))

    expect(await screen.findByText('The Bear retirée de ta bibliothèque.')).toBeInTheDocument()
    expect(await db.library.count()).toBe(0)
    expect(
      await screen.findByRole('button', { name: 'Ajouter à ma bibliothèque' }),
    ).toBeInTheDocument()
  })
})

describe('Page série non suivie', () => {
  it('charge la série depuis TVmaze et permet de l’ajouter', async () => {
    vi.mocked(tvmaze.getShowWithEpisodes).mockResolvedValue({ show, episodes })
    const user = renderShow()

    expect(await screen.findByRole('heading', { level: 1, name: 'The Bear' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Progression' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /vu$/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ajouter à ma bibliothèque' }))
    await user.click(await screen.findByRole('button', { name: 'Je commence' }))

    expect(await screen.findByText('The Bear ajoutée à ta bibliothèque.')).toBeInTheDocument()
    expect(await screen.findByText('0 / 3 épisodes vus')).toBeInTheDocument()
  })

  it('affiche une erreur et permet de réessayer', async () => {
    vi.mocked(tvmaze.getShowWithEpisodes)
      .mockRejectedValueOnce(new TvmazeError('http', 'TVmaze a répondu 503.', 503))
      .mockResolvedValueOnce({ show, episodes })
    const user = renderShow()

    expect(await screen.findByRole('alert')).toHaveTextContent('TVmaze a répondu 503.')
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'The Bear' })).toBeInTheDocument()
  })
})

describe('Mon avis', () => {
  it('note la série, retire la note et ajoute un coup de cœur', async () => {
    await seedShow(show, episodes, { watched: [11] })
    const user = renderShow()

    const review = await screen.findByRole('region', { name: 'Mon avis' })
    const fourStars = within(review).getByRole('radio', { name: '4 étoiles' })
    expect(fourStars).toHaveAttribute('aria-checked', 'false')

    await user.click(fourStars)
    expect(
      await within(review).findByRole('radio', { name: '4 étoiles', checked: true }),
    ).toBeInTheDocument()
    expect(fakeRemote.shows.get(1)?.rating).toBe(4)

    // Recliquer sur la note la retire.
    await user.click(within(review).getByRole('radio', { name: '4 étoiles' }))
    expect(
      await within(review).findByRole('radio', { name: '4 étoiles', checked: false }),
    ).toBeInTheDocument()
    expect(fakeRemote.shows.get(1)?.rating).toBeNull()

    const heart = within(review).getByRole('button', { name: 'Coup de cœur' })
    await user.click(heart)
    expect(
      await within(review).findByRole('button', { name: 'Coup de cœur', pressed: true }),
    ).toBeInTheDocument()
    expect(fakeRemote.shows.get(1)?.favorite).toBe(true)
  })

  it('hors ligne, la note n’est pas modifiée et un message l’explique', async () => {
    await seedShow(show, episodes, { rating: 3 })
    const user = renderShow()
    const review = await screen.findByRole('region', { name: 'Mon avis' })
    expect(within(review).getByRole('radio', { name: '3 étoiles' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    fakeRemote.failWith(new Error('hors ligne'))
    await user.click(within(review).getByRole('radio', { name: '5 étoiles' }))

    expect(await screen.findByText('Une erreur inattendue est survenue.')).toBeInTheDocument()
    expect(within(review).getByRole('radio', { name: '3 étoiles' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('n’apparaît pas pour une série non suivie', async () => {
    vi.mocked(tvmaze.getShowWithEpisodes).mockResolvedValue({ show, episodes })
    renderShow()
    expect(await screen.findByRole('heading', { level: 1, name: 'The Bear' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Mon avis' })).not.toBeInTheDocument()
  })
})

describe('Marquer en lot', () => {
  it('marquer un épisode propose de marquer aussi les précédents non vus', async () => {
    await seedShow(show, episodes)
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Saison 2' }))
    await user.click(screen.getByRole('button', { name: 'S02E01 vu' }))

    const prompt = await screen.findByRole('group', {
      name: 'Marquer aussi les 2 épisodes précédents comme vus ?',
    })
    await user.click(within(prompt).getByRole('button', { name: 'Oui' }))

    expect(await screen.findByText('2 épisodes marqués comme vus.')).toBeInTheDocument()
    expect([...fakeRemote.watched.keys()].sort()).toEqual([11, 12, 21])
    expect(await screen.findByText('3 / 3 épisodes vus')).toBeInTheDocument()
  })

  it('démarquer un épisode propose de démarquer aussi les suivants ; « Non » ne change rien', async () => {
    await seedShow(show, episodes, { watched: [11, 12, 21] })
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Saison 1' }))
    await user.click(screen.getByRole('button', { name: 'S01E01 vu' }))

    const prompt = await screen.findByRole('group', {
      name: 'Marquer aussi les 2 épisodes suivants comme non vus ?',
    })
    await user.click(within(prompt).getByRole('button', { name: 'Non' }))

    expect(screen.queryByRole('group', { name: /épisodes suivants/ })).not.toBeInTheDocument()
    expect([...fakeRemote.watched.keys()].sort()).toEqual([12, 21])
  })

  it('« Oui » démarque aussi les suivants', async () => {
    await seedShow(show, episodes, { watched: [11, 12, 21] })
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Saison 1' }))
    await user.click(screen.getByRole('button', { name: 'S01E02 vu' }))
    const prompt = await screen.findByRole('group', {
      name: 'Marquer aussi l’épisode suivant comme non vu ?',
    })
    await user.click(within(prompt).getByRole('button', { name: 'Oui' }))

    expect(await screen.findByText('1 épisode marqué comme non vu.')).toBeInTheDocument()
    expect([...fakeRemote.watched.keys()]).toEqual([11])
  })

  it('pas de proposition quand il n’y a rien d’autre à marquer', async () => {
    await seedShow(show, episodes)
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Saison 1' }))
    await user.click(screen.getByRole('button', { name: 'S01E01 vu' }))

    expect(await screen.findByText('1 / 3 épisodes vus')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Marquer aussi/ })).not.toBeInTheDocument()
  })
})

describe('Saison par défaut', () => {
  it('une série terminée et entièrement vue s’ouvre sur sa dernière saison', async () => {
    const ended = makeShow({ id: 1, name: 'The Bear', status: 'ended' })
    const aired = episodes.slice(0, 3)
    await seedShow(ended, aired, { watched: [11, 12, 21] })
    renderShow()

    expect(await screen.findByRole('list', { name: 'Épisodes de la saison 2' })).toBeInTheDocument()
  })
})

describe('Demi-étoiles', () => {
  it('note 4,5 étoiles et l’affiche à moitié', async () => {
    await seedShow(show, episodes)
    const user = renderShow()

    const review = await screen.findByRole('region', { name: 'Mon avis' })
    await user.click(within(review).getByRole('radio', { name: '4,5 étoiles' }))

    expect(
      await within(review).findByRole('radio', { name: '4,5 étoiles', checked: true }),
    ).toBeInTheDocument()
    expect(fakeRemote.shows.get(1)?.rating).toBe(4.5)
    expect(within(review).getByRole('radio', { name: '0,5 étoile' })).toBeInTheDocument()
  })
})

describe('Série arrêtée', () => {
  it('arrête la série puis la reprend, sans perdre la progression', async () => {
    await seedShow(show, episodes, { watched: [11] })
    vi.mocked(tvmaze.getShowWithEpisodes).mockResolvedValue({ show, episodes })
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Arrêter cette série' }))

    expect(await screen.findByText('The Bear arrêtée.')).toBeInTheDocument()
    const notice = await screen.findByRole('region', { name: 'Série arrêtée' })
    expect(notice).toHaveTextContent('Ta progression et ton avis sont conservés.')
    expect((await db.library.get(1))?.stoppedAt).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Arrêter cette série' })).not.toBeInTheDocument()
    // Les épisodes restent modifiables, la progression est intacte.
    expect(screen.getByText('1 / 3 épisodes vus')).toBeInTheDocument()

    await user.click(within(notice).getByRole('button', { name: 'Reprendre la série' }))
    expect(await screen.findByText('The Bear reprise.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Série arrêtée' })).not.toBeInTheDocument()
    expect((await db.library.get(1))?.stoppedAt).toBeNull()
  })

  it('hors ligne, la série n’est pas arrêtée et un message l’explique', async () => {
    await seedShow(show, episodes)
    vi.mocked(tvmaze.getShowWithEpisodes).mockResolvedValue({ show, episodes })
    fakeRemote.failWith(new Error('Failed to fetch'))
    const user = renderShow()

    await user.click(await screen.findByRole('button', { name: 'Arrêter cette série' }))

    expect(await screen.findByRole('button', { name: 'Arrêter cette série' })).toBeEnabled()
    expect((await db.library.get(1))?.stoppedAt).toBeNull()
    expect(screen.queryByRole('region', { name: 'Série arrêtée' })).not.toBeInTheDocument()
    fakeRemote.failWith(null)
  })
})
