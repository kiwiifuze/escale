/**
 * Deux coques distinctes autour des mêmes écrans :
 * - mobile (téléphone, app Android) : en-tête, navigation fixe en bas, une colonne ;
 * - bureau (site sur grand écran) : barre latérale, contenu large sur plusieurs colonnes.
 */
import { CircleUserRound } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { BottomNav } from '../ui/BottomNav'
import { OfflineBanner } from '../ui/OfflineBanner'
import { SideNav } from '../ui/SideNav'
import { useIsDesktop } from '../ui/useMediaQuery'
import { paths } from './paths'

export function AppLayout() {
  return useIsDesktop() ? <DesktopLayout /> : <MobileLayout />
}

function MobileLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col">
      {/* safe-area-inset-top : sous la barre d'état Android (affichage bord à bord). */}
      <header className="sticky top-0 z-10 bg-surface pt-[env(safe-area-inset-top)] shadow-soft">
        <div className="flex h-16 items-center justify-between px-4">
          <span className="text-h1 leading-none text-brand">escale</span>
          {/* Accès au profil en haut à droite, comme sur la maquette. */}
          <NavLink
            to={paths.profile}
            aria-label="Profil"
            className={({ isActive }) =>
              `flex size-11 items-center justify-center ${isActive ? 'text-brand' : 'text-ink-muted'}`
            }
          >
            <CircleUserRound aria-hidden size={26} strokeWidth={1.75} />
          </NavLink>
        </div>
        <OfflineBanner />
      </header>

      {/* Laisse la place à la navigation fixe du bas (et à la barre système Android). */}
      <main className="flex-1 px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  )
}

function DesktopLayout() {
  return (
    <div className="flex min-h-dvh">
      <SideNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <main className="mx-auto w-full max-w-6xl flex-1 px-10 pt-10 pb-16">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
