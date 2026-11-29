import { Navigate, Route, Routes } from 'react-router'
import { LoginPage } from '../features/auth/LoginPage'
import { NewPasswordPage } from '../features/auth/NewPasswordPage'
import { CalendarPage } from '../features/calendar/CalendarPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { ProfilePage } from '../features/profile/ProfilePage'
import { SearchPage } from '../features/search/SearchPage'
import { ShowPage } from '../features/show/ShowPage'
import { ToastProvider } from '../ui/toast'
import { AppLayout } from './AppLayout'
import { useAuth } from './auth-context'
import { AuthProvider } from './AuthProvider'
import { paths } from './paths'

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </ToastProvider>
  )
}

/** Affiche la connexion, le choix d'un nouveau mot de passe ou l'application selon la session. */
function AuthGate() {
  const { state, finishRecovery } = useAuth()

  switch (state.status) {
    case 'loading':
      return <Splash message="Chargement…" />
    case 'signed-out':
      return <LoginPage />
    case 'recovery':
      return <NewPasswordPage onDone={() => void finishRecovery()} />
    case 'signed-in':
      return state.ready ? <AppRoutes /> : <Splash message="Synchronisation de ta bibliothèque…" />
  }
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path={paths.library} element={<LibraryPage />} />
        <Route path={paths.search} element={<SearchPage />} />
        <Route path={paths.calendar} element={<CalendarPage />} />
        <Route path={paths.show} element={<ShowPage />} />
        <Route path={paths.profile} element={<ProfilePage />} />
        <Route path="*" element={<Navigate to={paths.library} replace />} />
      </Route>
    </Routes>
  )
}

function Splash({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background">
      <p className="text-display text-brand">escale</p>
      <p role="status" className="text-small text-ink-muted">
        {message}
      </p>
    </div>
  )
}
