import { CalendarDays, CircleUserRound, LibraryBig, Search, type LucideIcon } from 'lucide-react'
import { paths } from '../app/paths'

export type Destination = { to: string; label: string; icon: LucideIcon }

/** Les trois destinations principales (UX §2), communes aux interfaces mobile et bureau. */
export const mainDestinations: Destination[] = [
  { to: paths.library, label: 'Séries', icon: LibraryBig },
  { to: paths.search, label: 'Recherche', icon: Search },
  { to: paths.calendar, label: 'Calendrier', icon: CalendarDays },
]

export const profileDestination: Destination = {
  to: paths.profile,
  label: 'Profil',
  icon: CircleUserRound,
}
