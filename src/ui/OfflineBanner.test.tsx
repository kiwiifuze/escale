import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OfflineBanner } from './OfflineBanner'

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
  window.dispatchEvent(new Event(online ? 'online' : 'offline'))
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('OfflineBanner', () => {
  it('n’affiche rien en ligne', () => {
    setOnline(true)
    render(<OfflineBanner />)
    expect(screen.queryByText(/Hors ligne/)).not.toBeInTheDocument()
  })

  it('apparaît et disparaît avec la connexion', () => {
    setOnline(true)
    render(<OfflineBanner />)

    act(() => setOnline(false))
    expect(screen.getByRole('status')).toHaveTextContent(
      'Hors ligne — tes séries restent disponibles.',
    )

    act(() => setOnline(true))
    expect(screen.queryByText(/Hors ligne/)).not.toBeInTheDocument()
  })
})
