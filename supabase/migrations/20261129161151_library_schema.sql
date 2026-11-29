-- Escale : bibliothèque et progression de l'utilisateur.
--
-- Seules les données personnelles sont stockées ici (séries suivies, épisodes vus, notes).
-- Les métadonnées des séries (titres, épisodes, dates) viennent de TVmaze et restent en cache
-- sur l'appareil : les identifiants show_id et episode_id sont ceux de TVmaze.
--
-- Chaque ligne appartient à un utilisateur ; les règles RLS garantissent qu'il ne voit et ne
-- modifie que ses propres lignes.

-- Séries suivies -------------------------------------------------------------------------------

create table public.user_shows (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  show_id integer not null check (show_id > 0),
  added_at timestamptz not null default now(),
  -- Note personnelle de 1 à 5 étoiles ; null = pas encore notée.
  rating smallint check (rating between 1 and 5),
  -- Coup de cœur, indépendant de la note.
  favorite boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, show_id)
);

comment on table public.user_shows is 'Séries suivies par chaque utilisateur, avec note et coup de cœur.';
comment on column public.user_shows.show_id is 'Identifiant TVmaze de la série.';

-- Épisodes vus -----------------------------------------------------------------------------------

create table public.watched_episodes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  episode_id integer not null check (episode_id > 0),
  show_id integer not null,
  watched_at timestamptz not null default now(),
  primary key (user_id, episode_id),
  -- Un épisode vu appartient à une série suivie ; retirer la série efface sa progression.
  foreign key (user_id, show_id) references public.user_shows (user_id, show_id) on delete cascade
);

comment on table public.watched_episodes is 'Épisodes vus par chaque utilisateur.';
comment on column public.watched_episodes.episode_id is 'Identifiant TVmaze de l''épisode.';

create index watched_episodes_user_show_idx on public.watched_episodes (user_id, show_id);

-- Mise à jour automatique de updated_at -----------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger user_shows_set_updated_at
before update on public.user_shows
for each row execute function public.set_updated_at();

-- Sécurité au niveau des lignes (RLS) -------------------------------------------------------------
-- `(select auth.uid())` est évalué une seule fois par requête (recommandation Supabase).

alter table public.user_shows enable row level security;
alter table public.watched_episodes enable row level security;

create policy "Lire ses séries" on public.user_shows
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Ajouter ses séries" on public.user_shows
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Modifier ses séries" on public.user_shows
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Retirer ses séries" on public.user_shows
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Lire ses épisodes vus" on public.watched_episodes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Marquer ses épisodes" on public.watched_episodes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Démarquer ses épisodes" on public.watched_episodes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Le rôle anonyme n'a aucun accès à ces tables.
revoke all on public.user_shows from anon;
revoke all on public.watched_episodes from anon;
