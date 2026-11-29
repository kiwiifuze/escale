import type { ReactNode } from 'react'

// États visuels de la DA (§13).
const tones = {
  /** À jour : fond vert, texte rose. */
  progress: 'bg-progress text-brand',
  /** À venir : mint, texte sombre. */
  info: 'bg-info text-ink',
  /** Arrêtée : gris de structure, texte atténué. */
  muted: 'bg-background text-ink-muted',
} as const

export function Badge({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-pill px-2 py-0.5 text-caption ${tones[tone]}`}
    >
      {children}
    </span>
  )
}

/** « • Nouvel épisode » en rose (DA §13). */
export function NewEpisodeMark() {
  return (
    <span className="flex items-center gap-1 text-caption text-brand">
      <span aria-hidden className="size-1.5 rounded-pill bg-brand" />
      Nouvel épisode
    </span>
  )
}
