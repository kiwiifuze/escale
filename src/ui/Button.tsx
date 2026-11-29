import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'

// Styles issus de la DA (§10 Boutons).
const variants: Record<Variant, string> = {
  primary: 'bg-progress text-brand',
  secondary: 'border border-brand bg-surface text-brand',
  ghost: 'text-brand',
}

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-button px-4 text-button transition-opacity disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}
