/**
 * Retours d'action discrets, sans modale (UX §10).
 * Annoncés aux lecteurs d'écran via une région aria-live.
 */
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { ToastContext } from './toast-context'

const TOAST_DURATION_MS = 4000

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const show = useCallback((next: string) => {
    clearTimeout(timer.current)
    setMessage(next)
    timer.current = setTimeout(() => setMessage(null), TOAST_DURATION_MS)
  }, [])

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        // Mobile : au-dessus de la navigation du bas. Bureau : pas de navigation en bas.
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4 lg:bottom-8"
      >
        {message && (
          <p className="rounded-card bg-surface-raised px-4 py-3 text-small text-ink shadow-raised">
            {message}
          </p>
        )}
      </div>
    </ToastContext>
  )
}
