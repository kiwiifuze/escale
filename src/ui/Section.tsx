import { useId, type ReactNode } from 'react'

/** Section titrée de la bibliothèque ou de la page série. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="mb-8">
      <h2 id={id} className="mb-3 text-h2 text-ink">
        {title}
      </h2>
      {children}
    </section>
  )
}
