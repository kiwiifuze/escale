import type { ReactNode } from 'react'

/** Mise en page des écrans d'authentification : marque au centre, carte de formulaire. */
export function AuthScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(3rem+env(safe-area-inset-bottom))]">
      <p className="mb-8 text-display text-brand">escale</p>
      <main className="w-full max-w-sm rounded-card bg-surface p-6 shadow-soft">
        <h1 className="mb-6 text-h2 text-ink">{title}</h1>
        {children}
      </main>
    </div>
  )
}
