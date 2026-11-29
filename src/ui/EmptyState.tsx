import type { ReactNode } from 'react'

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-card bg-surface p-4 text-small text-ink-muted shadow-soft">{children}</p>
  )
}
