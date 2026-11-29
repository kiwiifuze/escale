import { WifiOff } from 'lucide-react'
import { useOnline } from './useOnline'

/** Hors ligne, la bibliothèque reste utilisable ; seules la recherche et les mises à jour attendent. */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null

  return (
    <p role="status" className="flex items-center gap-2 bg-info px-4 py-2 text-small text-ink">
      <WifiOff aria-hidden size={16} />
      Hors ligne — tes séries restent disponibles.
    </p>
  )
}
