/** Barre de progression discrète (DA §12) : track gris, avancement vert, 5 px. */
export function ProgressBar({ ratio, label }: { ratio: number; label: string }) {
  const percent = Math.round(Math.min(Math.max(ratio, 0), 1) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className="h-[5px] w-full overflow-hidden rounded-pill bg-background"
    >
      <div className="h-full rounded-pill bg-progress" style={{ width: `${percent}%` }} />
    </div>
  )
}
