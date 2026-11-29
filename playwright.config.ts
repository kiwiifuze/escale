/**
 * Tests de bout en bout sur le build de production, en viewport mobile 390 × 844 (UX §12).
 * - Supabase : instance LOCALE réelle (`pnpm db:start`), un compte jetable par test.
 * - TVmaze : simulé (tests/e2e/tvmaze-mock.ts), aucun appel réseau réel.
 */
import { defineConfig } from '@playwright/test'
import { localSupabase } from './tests/e2e/supabase-env.ts'

const PORT = 4174
const supabase = localSupabase()

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  projects: [
    // Parcours fonctionnels, interface mobile (390 × 844, réglages communs ci-dessous).
    { name: 'e2e', grepInvert: /@screenshots/, testIgnore: /desktop\.spec\.ts/ },
    // Interface web bureau.
    {
      name: 'e2e-desktop',
      testMatch: /desktop\.spec\.ts/,
      use: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false },
    },
    // Captures du README (docs/assets) : `pnpm screenshots`, hors de la suite de tests.
    { name: 'screenshots', grep: /@screenshots/ },
  ],
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    // Le service worker ne doit pas court-circuiter les réponses simulées.
    serviceWorkers: 'block',
    trace: 'on-first-retry',
  },
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // Le build pointe vers le Supabase local (prioritaire sur .env.local).
    env: {
      VITE_SUPABASE_URL: supabase.url,
      VITE_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
    },
  },
})
