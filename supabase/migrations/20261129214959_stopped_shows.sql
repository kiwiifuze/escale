-- Séries arrêtées : l'utilisateur a décidé de ne plus suivre la série (elle ne lui plaisait plus).
-- La série reste dans sa bibliothèque avec sa progression et son avis ; elle sort simplement
-- des sections « À regarder », « À venir » et du calendrier.
-- null : série suivie normalement ; une date : arrêtée à cette date.

alter table public.user_shows add column stopped_at timestamptz;

comment on column public.user_shows.stopped_at is
  'Date à laquelle l''utilisateur a arrêté la série ; null si elle est suivie.';
