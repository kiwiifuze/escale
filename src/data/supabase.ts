/**
 * Client Supabase, créé à la première utilisation.
 * L'URL et la clé publique viennent de l'environnement (.env.local, voir .env.example).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export function getSupabase(): SupabaseClient {
  if (client) return client

  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    throw new Error(
      'Supabase n’est pas configuré : renseigne VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY (voir .env.example).',
    )
  }

  client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      // Lit le jeton du lien « mot de passe oublié » au retour sur l'application.
      detectSessionInUrl: true,
    },
  })
  return client
}
