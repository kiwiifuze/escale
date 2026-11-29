import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { tvmaze, TvmazeError } from '../../data/tvmaze/client'
import { makeEpisode, makeShow } from '../../test/factories'

vi.mock('../../data/tvmaze/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data/tvmaze/client')>()
  return { ...actual, tvmaze: { searchShows: vi.fn(), getShowWithEpisodes: vi.fn() } }
})

const searchShows = vi.mocked(tvmaze.searchShows)
const getShowWithEpisodes = vi.mocked(tvmaze.getShowWithEpisodes)

const startedShow = makeShow({ id: 1, name: 'The Bear', year: 2022, network: 'FX' })
const startedEpisodes = [
  makeEpisode({ id: 11, showId: 1, season: 1, number: 1, airstamp: '2022-06-23T04:00:00Z' }),
  makeEpisode({ id: 12, showId: 1, season: 1, number: 2, airstamp: '2022-06-23T04:00:00Z' }),
  makeEpisode({ id: 21, showId: 1, season: 2, number: 1, airstamp: '2023-06-22T04:00:00Z' }),
  makeEpisode({ id: 22, showId: 1, season: 2, number: 2, airstamp: '2099-01-01T04:00:00Z' }),
]
const newShow = makeShow({ id: 2, name: 'Nouvelle série', kind: 'anime' })
const newEpisodes = [makeEpisode({ id: 31, showId: 2, airstamp: '2099-01-01T04:00:00Z' })]

/** Affiche la Recherche, une fois la session et la synchronisation du compte terminées. */
async function renderSearch() {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={['/recherche']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('searchbox')
  return user
}

async function watchedIds() {
  return (await db.watched.toCollection().primaryKeys()).sort()
}

beforeEach(() => {
  getShowWithEpisodes.mockImplementation(async (id) =>
    id === 1
      ? { show: startedShow, episodes: startedEpisodes }
      : { show: newShow, episodes: newEpisodes },
  )
})

afterEach(async () => {
  vi.resetAllMocks()
  await Promise.all(db.tables.map((table) => table.clear()))
})

describe('Recherche', () => {
  it('affiche un état initial léger', async () => {
    await renderSearch()
    expect(screen.getByRole('heading', { name: 'Rechercher une série' })).toBeInTheDocument()
    expect(screen.getByText(/Cherche une série ou un anime/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'TVmaze' })).toHaveAttribute(
      'href',
      'https://www.tvmaze.com',
    )
  })

  it('affiche les résultats avec leurs informations essentielles', async () => {
    searchShows.mockResolvedValue([startedShow, newShow])
    const user = await renderSearch()

    await user.type(screen.getByRole('searchbox'), 'bear')

    const card = await screen.findByRole('article', { name: 'The Bear' })
    expect(within(card).getByText('2022 · Série · FX')).toBeInTheDocument()
    expect(screen.getByRole('article', { name: 'Nouvelle série' })).toBeInTheDocument()
    expect(searchShows).toHaveBeenLastCalledWith('bear')
  })

  it('signale une recherche sans résultat', async () => {
    searchShows.mockResolvedValue([])
    const user = await renderSearch()

    await user.type(screen.getByRole('searchbox'), 'zzz')

    expect(await screen.findByText(/Aucun résultat pour « zzz »/)).toBeInTheDocument()
  })

  it('affiche une erreur puis permet de réessayer', async () => {
    searchShows
      .mockRejectedValueOnce(new TvmazeError('http', 'TVmaze a répondu 503.', 503))
      .mockResolvedValueOnce([startedShow])
    const user = await renderSearch()

    await user.type(screen.getByRole('searchbox'), 'bear')
    expect(await screen.findByRole('alert')).toHaveTextContent('TVmaze a répondu 503.')

    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByRole('article', { name: 'The Bear' })).toBeInTheDocument()
  })
})

describe('Ajout', () => {
  it('ajoute directement une série sans épisode sorti', async () => {
    searchShows.mockResolvedValue([newShow])
    const user = await renderSearch()
    await user.type(screen.getByRole('searchbox'), 'nouvelle')

    await user.click(await screen.findByRole('button', { name: 'Ajouter Nouvelle série' }))

    expect(await screen.findByText('Nouvelle série ajoutée à ta bibliothèque.')).toBeInTheDocument()
    const card = screen.getByRole('article', { name: 'Nouvelle série' })
    expect(await within(card).findByText('Suivie')).toBeInTheDocument()
    expect(screen.queryByText('Où en es-tu ?')).not.toBeInTheDocument()
  })

  it('demande « Où en es-tu ? » puis « Je suis à jour » marque les épisodes sortis', async () => {
    searchShows.mockResolvedValue([startedShow])
    const user = await renderSearch()
    await user.type(screen.getByRole('searchbox'), 'bear')

    await user.click(await screen.findByRole('button', { name: 'Ajouter The Bear' }))
    await user.click(await screen.findByRole('button', { name: 'Je suis à jour' }))

    expect(await screen.findByText('The Bear ajoutée à ta bibliothèque.')).toBeInTheDocument()
    expect(await watchedIds()).toEqual([11, 12, 21])
  })

  it('« Choisir l’épisode » marque les épisodes précédant le choix', async () => {
    searchShows.mockResolvedValue([startedShow])
    const user = await renderSearch()
    await user.type(screen.getByRole('searchbox'), 'bear')
    await user.click(await screen.findByRole('button', { name: 'Ajouter The Bear' }))
    await user.click(await screen.findByRole('button', { name: "Choisir l'épisode" }))

    // Seuls les épisodes déjà sortis sont proposés.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Saison' }), '2')
    const episodeSelect = screen.getByRole('combobox', { name: 'Épisode' })
    expect(within(episodeSelect).getAllByRole('option')).toHaveLength(1)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Saison' }), '1')
    await user.selectOptions(episodeSelect, '12')
    await user.click(screen.getByRole('button', { name: 'Valider' }))

    await waitFor(async () => expect(await watchedIds()).toEqual([11]))
  })

  it('« Annuler » referme la question sans rien ajouter', async () => {
    searchShows.mockResolvedValue([startedShow])
    const user = await renderSearch()
    await user.type(screen.getByRole('searchbox'), 'bear')
    await user.click(await screen.findByRole('button', { name: 'Ajouter The Bear' }))

    await user.click(await screen.findByRole('button', { name: 'Annuler' }))

    expect(screen.queryByText('Où en es-tu ?')).not.toBeInTheDocument()
    expect(await db.library.count()).toBe(0)
  })

  it('affiche l’erreur dans la carte si la série ne peut pas être chargée', async () => {
    searchShows.mockResolvedValue([startedShow])
    getShowWithEpisodes.mockRejectedValue(
      new TvmazeError('not-found', 'Série introuvable sur TVmaze.', 404),
    )
    const user = await renderSearch()
    await user.type(screen.getByRole('searchbox'), 'bear')

    await user.click(await screen.findByRole('button', { name: 'Ajouter The Bear' }))

    const card = screen.getByRole('article', { name: 'The Bear' })
    expect(await within(card).findByRole('alert')).toHaveTextContent('Série introuvable')
  })
})
