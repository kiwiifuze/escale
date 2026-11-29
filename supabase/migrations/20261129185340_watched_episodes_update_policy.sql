-- Correctif : enregistrer un épisode déjà marqué comme vu était refusé.
--
-- L'application enregistre les épisodes vus avec un « upsert » (INSERT … ON CONFLICT DO UPDATE).
-- Quand la ligne existe déjà, PostgreSQL applique la règle RLS de mise à jour (UPDATE) ;
-- la table n'en avait pas, d'où un refus « new row violates row-level security policy »
-- (code 42501), affiché à tort comme « session expirée ».

create policy "Mettre à jour ses épisodes vus" on public.watched_episodes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
