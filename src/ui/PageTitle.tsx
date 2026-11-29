import type { ReactNode } from 'react'

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-6 text-h1 text-ink">{children}</h1>
}
