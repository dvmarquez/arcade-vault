-- SPEC 08 — Publica BLOQUE BUSTER en el catálogo con puntuaciones de demo.

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (
  'bloque-buster',
  'BLOQUE BUSTER',
  'Rebota la pelota y destruye muros de neón.',
  'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
  'ARCADE',
  'cover-bricks',
  'cyan',
  3
);

-- Demo: 12 jugadores distintos de la lista PLAYERS, semilla fija para que sea reproducible.
-- Rango 200–3.400: el máximo teórico del juego es 3.640 (364 bloques × 10).
select setseed(0.08);

insert into public.scores (game_id, player, score, created_at)
select
  'bloque-buster',
  p.name,
  200 + floor(random() * 3201)::int,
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
