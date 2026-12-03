-- SPEC 07 — Publica CAÍDA en el catálogo con puntuaciones de demo.

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (
  'caida',
  'CAÍDA',
  'Encaja las piezas antes de que el techo te aplaste.',
  'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
  'PUZZLE',
  'cover-tetro',
  'magenta',
  2
);

-- Demo: 12 jugadores distintos de la lista PLAYERS, semilla fija para que sea reproducible.
select setseed(0.07);

insert into public.scores (game_id, player, score, created_at)
select
  'caida',
  p.name,
  2000 + floor(random() * 178001)::int,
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
