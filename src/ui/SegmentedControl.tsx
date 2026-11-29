/**
 * Sélecteur segmenté (choix exclusif parmi quelques options), dans la DA :
 * pastille de surface, option active en rose sur le fond gris-vert, sans ombre forte.
 * Plus discret que les filtres (pastilles roses pleines) : il règle l'affichage, il ne filtre pas.
 */
import { useId } from 'react'

interface Props<T extends string> {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}

export function SegmentedControl<T extends string>({ label, value, options, onChange }: Props<T>) {
  const labelId = useId()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span id={labelId} className="text-caption text-ink-muted">
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="inline-flex rounded-pill bg-surface p-1 shadow-soft"
      >
        {options.map((option) => {
          const active = option.value === value
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className={`h-8 rounded-pill px-3 text-small transition-colors ${
                active ? 'bg-background font-semibold text-brand' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
