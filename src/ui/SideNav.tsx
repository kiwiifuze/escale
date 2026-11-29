/** Navigation bureau : barre latérale fixe avec la marque, les destinations et le profil. */
import { NavLink } from 'react-router'
import { mainDestinations, profileDestination, type Destination } from './destinations'

export function SideNav() {
  return (
    <nav
      aria-label="Navigation principale"
      className="sticky top-0 flex h-dvh w-64 shrink-0 flex-col border-r border-border bg-surface px-4 py-8"
    >
      <span className="mb-10 px-3 text-display leading-none text-brand">escale</span>
      <ul className="flex flex-col gap-1">
        {mainDestinations.map((destination) => (
          <li key={destination.to}>
            <SideNavLink destination={destination} />
          </li>
        ))}
      </ul>
      <div className="mt-auto border-t border-border pt-4">
        <SideNavLink destination={profileDestination} />
      </div>
    </nav>
  )
}

function SideNavLink({ destination: { to, label, icon: Icon } }: { destination: Destination }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `flex h-11 items-center gap-3 rounded-button px-3 text-body-lg ${
          isActive ? 'bg-background text-brand' : 'text-ink-muted hover:bg-background'
        }`
      }
    >
      <Icon aria-hidden size={22} strokeWidth={1.75} />
      {label}
    </NavLink>
  )
}
