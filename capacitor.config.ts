/**
 * Application Android (Capacitor) : la même application web, embarquée dans un APK.
 * Build : `pnpm android:build` (variante « android » de Vite, voir vite.config.ts).
 */
import type { CapacitorConfig } from '@capacitor/cli'

// Développement uniquement : l'émulateur joint le Supabase local du PC en HTTP (10.0.2.2:54321).
// Android interdit le HTTP en clair par défaut ; on ne l'autorise que pour ce cas
// (`pnpm android:build:local`), jamais dans un build destiné au téléphone.
const localBackend = process.env.ESCALE_LOCAL_BACKEND === '1'

const config: CapacitorConfig = {
  appId: 'app.escale',
  appName: 'Escale',
  webDir: 'dist',
  android: {
    allowMixedContent: localBackend,
  },
  server: localBackend ? { cleartext: true } : undefined,
  plugins: {
    SystemBars: {
      // Les zones système (barre d'état, barre de navigation) sont exposées en CSS
      // via env(safe-area-inset-*) : l'interface s'en écarte elle-même.
      insetsHandling: 'css',
    },
  },
}

export default config
