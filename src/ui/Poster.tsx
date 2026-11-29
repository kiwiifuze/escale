import { Tv } from 'lucide-react'
import { useState } from 'react'

// Tailles de la DA (§16 Posters).
const sizes = {
  thumb: 'h-14 w-10',
  search: 'h-20 w-14',
  library: 'h-28 w-20',
  /** Page série : taille bibliothèque sur mobile, grand visuel sur bureau. */
  detail: 'h-28 w-20 lg:h-auto lg:w-56 lg:aspect-[2/3]',
} as const

export function Poster({ src, size }: { src: string | null; size: keyof typeof sizes }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        aria-hidden
        className={`${sizes[size]} flex shrink-0 items-center justify-center rounded-sm border border-border bg-background text-ink-muted`}
      >
        <Tv size={20} strokeWidth={1.5} />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizes[size]} shrink-0 rounded-sm object-cover`}
    />
  )
}
