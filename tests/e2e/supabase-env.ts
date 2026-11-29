/**
 * Accès à l'instance Supabase LOCALE pour les tests de bout en bout (`pnpm db:start`).
 * Les clés sont lues avec `supabase status` : ce sont les clés de démonstration de la pile locale.
 */
import { execSync } from 'node:child_process'

export interface LocalSupabase {
  url: string
  publishableKey: string
  /** Clé d'administration locale : création et suppression des comptes de test. */
  serviceRoleKey: string
}

export function localSupabase(): LocalSupabase {
  // Mis en cache dans l'environnement : les workers Playwright en héritent.
  if (!process.env.E2E_SUPABASE) {
    let raw: string
    try {
      raw = execSync('pnpm exec supabase status -o json', {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
    } catch {
      throw new Error('Supabase local introuvable : lance `pnpm db:start` avant les tests e2e.')
    }
    const status = JSON.parse(raw.slice(raw.indexOf('{'))) as Record<string, string>
    process.env.E2E_SUPABASE = JSON.stringify({
      url: status.API_URL,
      publishableKey: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
      serviceRoleKey: status.SERVICE_ROLE_KEY,
    } satisfies LocalSupabase)
  }
  return JSON.parse(process.env.E2E_SUPABASE) as LocalSupabase
}
