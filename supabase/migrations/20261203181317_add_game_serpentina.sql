-- SPEC 09 — Publica SERPENTINA en el catálogo con puntuaciones de demo.

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (
  'serpentina',
  'SERPENTINA',
  'Crece sin morder tu propia cola.',
  'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
  'ARCADE',
  'cover-snake',
  'green',
  4
);

-- Demo: 12 jugadores distintos de la lista PLAYERS, semilla fija para que sea reproducible.
-- Rango 100–3.000: de partidas cortas a unas 50 comidas (nivel 10 completo = 2.750).
select setseed(0.09);

insert into public.scores (game_id, player, score, created_at)
select
  'serpentina',
  p.name,
  100 + floor(random() * 2901)::int,
  now() - random() * interval '60 days'
from (
  select name
  from unnest(array[
    'PX_KAI', 'NEONFOX', 'Z3R0COOL', 'M00NRYU', 'VAULT_07', 'GLITCHA',
    'ATARI_KID', 'CYBER_LU', 'MAGENTA88', 'SCANLINE', 'BIT_LORD', 'ARKADYA',
    'DROID_X', 'RGB_QUEEN', 'PIXEL_DAD', 'RETROVIRA', 'VECTORX', 'JOY_STK'
  ]) as name
  order by random()
  limit 12
) p;
