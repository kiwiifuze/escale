-- Tests de la base Escale (pgTAP) : `pnpm db:test`.
-- Chaque test tourne dans une transaction annulée à la fin : la base locale n'est pas modifiée.
begin;

create extension if not exists pgtap with schema extensions;

select plan(25);

-- Deux utilisateurs de test.
insert into auth.users (id, email)
values
  ('00000000-0000-4000-a000-00000000000a', 'alice@escale.test'),
  ('00000000-0000-4000-a000-00000000000b', 'bob@escale.test');

-- Alice ------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$ insert into public.user_shows (show_id) values (1), (2) $$,
  'Alice ajoute deux séries (user_id déduit de la session)'
);
select lives_ok(
  $$ insert into public.watched_episodes (episode_id, show_id) values (11, 1), (12, 1) $$,
  'Alice marque deux épisodes'
);
select results_eq(
  $$ select user_id::text from public.user_shows limit 1 $$,
  $$ values ('00000000-0000-4000-a000-00000000000a') $$,
  'Les lignes appartiennent à Alice'
);

-- Réenregistrer un épisode déjà vu (upsert de l'application) : régression du 2026-11-29.
select lives_ok(
  $$ insert into public.watched_episodes (episode_id, show_id) values (11, 1), (13, 1)
     on conflict (user_id, episode_id) do update
       set show_id = excluded.show_id, watched_at = excluded.watched_at $$,
  'Alice peut réenregistrer un épisode déjà vu (upsert)'
);
select results_eq(
  $$ select count(*)::int from public.watched_episodes $$,
  $$ values (3) $$,
  'L''upsert ne crée pas de doublon'
);

-- Notes et coups de cœur
select lives_ok(
  $$ update public.user_shows set rating = 5, favorite = true where show_id = 1 $$,
  'Alice note une série 5 étoiles et en fait un coup de cœur'
);
select throws_ok(
  $$ update public.user_shows set rating = 6 where show_id = 1 $$,
  '23514', null,
  'Une note au-delà de 5 est refusée'
);
select throws_ok(
  $$ update public.user_shows set rating = 0 where show_id = 1 $$,
  '23514', null,
  'Une note de 0 est refusée'
);
select results_eq(
  $$ select rating::int, favorite from public.user_shows where show_id = 1 $$,
  $$ values (5, true) $$,
  'La note et le coup de cœur sont enregistrés'
);

-- Demi-étoiles (0,5 à 5 par pas de 0,5)
select lives_ok(
  $$ update public.user_shows set rating = 4.5 where show_id = 2 $$,
  'Une note de 4,5 étoiles est acceptée'
);
select lives_ok(
  $$ update public.user_shows set rating = 0.5 where show_id = 2 $$,
  'Une note de 0,5 étoile est acceptée'
);
select throws_ok(
  $$ update public.user_shows set rating = 3.3 where show_id = 2 $$,
  '23514', null,
  'Une note qui n''est pas un multiple de 0,5 est refusée'
);
select results_eq(
  $$ select rating from public.user_shows where show_id = 2 $$,
  $$ values (0.5::numeric) $$,
  'La demi-étoile est conservée exactement'
);

-- Séries arrêtées
select lives_ok(
  $$ update public.user_shows set stopped_at = now() where show_id = 2 $$,
  'Alice arrête une série'
);
select results_eq(
  $$ select stopped_at is not null, rating from public.user_shows where show_id = 2 $$,
  $$ values (true, 0.5::numeric) $$,
  'L''arrêt conserve la note (et la série reste dans la bibliothèque)'
);
select lives_ok(
  $$ update public.user_shows set stopped_at = null where show_id = 2 $$,
  'Alice reprend la série'
);

-- Intégrité
select throws_ok(
  $$ insert into public.watched_episodes (episode_id, show_id) values (99, 42) $$,
  '23503', null,
  'Impossible de marquer un épisode d''une série non suivie'
);

-- Bob : isolation des données ------------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-00000000000b", "role": "authenticated"}';

select is_empty($$ select * from public.user_shows $$, 'Bob ne voit pas les séries d''Alice');
select is_empty($$ select * from public.watched_episodes $$, 'Bob ne voit pas les épisodes d''Alice');
select throws_ok(
  $$ insert into public.user_shows (user_id, show_id)
     values ('00000000-0000-4000-a000-00000000000a', 3) $$,
  '42501', null,
  'Bob ne peut pas ajouter une série au nom d''Alice'
);
select is_empty(
  $$ update public.user_shows set rating = 1 returning show_id $$,
  'Bob ne peut pas modifier les notes d''Alice'
);
select is_empty(
  $$ delete from public.user_shows returning show_id $$,
  'Bob ne peut pas retirer les séries d''Alice'
);
select is_empty(
  $$ update public.watched_episodes set watched_at = now() returning episode_id $$,
  'Bob ne peut pas modifier les épisodes vus d''Alice'
);

-- Alice : retrait en cascade -------------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-4000-a000-00000000000a", "role": "authenticated"}';

delete from public.user_shows where show_id = 1;
select is_empty(
  $$ select * from public.watched_episodes where show_id = 1 $$,
  'Retirer une série efface sa progression'
);

-- Visiteur non connecté -----------------------------------------------------------------------------
set local role anon;
select throws_ok(
  $$ select * from public.user_shows $$,
  '42501', null,
  'Un visiteur non connecté n''a aucun accès'
);

select * from finish();
rollback;
