import { NavLink } from 'react-router'
import { mainDestinations } from './destinations'
import { useTextInputFocused } from './useTextInputFocused'

/**
 * Navigation mobile, fixe en bas de l'écran (UX §2).
 * Masquée pendant la saisie : sinon le clavier la remonte et elle mange la moitié de l'écran.
 */
export function BottomNav() {
  const typing = useTextInputFocused()
  if (typing) return null

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex h-16 max-w-xl">
        {mainDestinations.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-1 text-caption ${
                  isActive ? 'text-brand' : 'text-ink-muted'
                }`
              }
            >
              <Icon aria-hidden size={24} strokeWidth={1.75} />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
