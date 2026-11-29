import { useId, type InputHTMLAttributes } from 'react'

/** Champ de formulaire avec libellé visible (DA : input radius 8 px, bordure neutre). */
export function TextField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-small text-ink-muted">
        {label}
      </label>
      <input
        id={id}
        className="h-12 rounded-input border border-border bg-surface-raised px-3 text-body-lg text-ink focus:border-brand focus:outline-none"
        {...props}
      />
    </div>
  )
}
