-- Notes en demi-étoiles : 0,5 à 5 par pas de 0,5 (au lieu des entiers 1 à 5).
-- Les notes existantes (entières) sont conservées telles quelles.

alter table public.user_shows drop constraint user_shows_rating_check;

alter table public.user_shows
  alter column rating type numeric(2, 1) using rating::numeric(2, 1);

alter table public.user_shows
  add constraint user_shows_rating_check
  check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2));

comment on column public.user_shows.rating is
  'Note personnelle de 0,5 à 5 étoiles, par demi-étoile ; null = pas encore notée.';
