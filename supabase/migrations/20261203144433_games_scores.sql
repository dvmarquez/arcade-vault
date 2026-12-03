-- SPEC 06 — Catálogo (games) y puntuaciones (scores) con sus vistas de lectura.

-- ─── Tablas ──────────────────────────────────────────────────────────────────

create table public.games (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE', 'PUZZLE', 'SHOOTER', 'VERSUS')),
  cover       text not null,
  color       text not null check (color in ('cyan', 'magenta', 'yellow', 'green')),
  sort_order  int  not null unique
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games (id),
  player      text not null check (player ~ '^[A-Z0-9_]{1,10}$'),
  score       int  not null check (score between 0 and 9999999),
  created_at  timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc, created_at);

-- ─── Vistas ──────────────────────────────────────────────────────────────────

-- Mejor marca de cada jugador por juego. Empate en score: gana la marca más antigua.
create view public.leaderboard
with (security_invoker = true) as
select
  b.game_id,
  b.player,
  b.score,
  b.created_at,
  row_number() over (partition by b.game_id order by b.score desc, b.created_at asc) as rank
from (
  select distinct on (s.game_id, s.player)
    s.game_id, s.player, s.score, s.created_at
  from public.scores s
  order by s.game_id, s.player, s.score desc, s.created_at asc
) b;

-- Catálogo con estadísticas calculadas a partir de scores.
create view public.game_catalog
with (security_invoker = true) as
select
  g.id,
  g.title,
  g.short,
  g.long,
  g.cat,
  g.cover,
  g.color,
  g.sort_order,
  coalesce(max(s.score), 0) as best,
  count(s.id) as plays
from public.games g
left join public.scores s on s.game_id = g.id
group by g.id;

-- ─── Permisos ────────────────────────────────────────────────────────────────

alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games son públicos"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores son públicos"
  on public.scores for select
  to anon, authenticated
  using (true);

create policy "cualquiera puede guardar una puntuación de un juego publicado"
  on public.scores for insert
  to anon, authenticated
  with check (exists (select 1 from public.games g where g.id = game_id));

-- Partimos de cero y concedemos solo lo necesario.
revoke all on public.games, public.scores, public.leaderboard, public.game_catalog
  from anon, authenticated;

grant select on public.games, public.scores, public.leaderboard, public.game_catalog
  to anon, authenticated;

-- El cliente solo puede fijar estas columnas: ni id ni created_at.
grant insert (game_id, player, score) on public.scores to anon, authenticated;

-- ─── Datos iniciales ─────────────────────────────────────────────────────────

insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (
  'rocas',
  'ROCAS',
  'Pulveriza asteroides en gravedad cero.',
  'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.',
  'SHOOTER',
  'cover-rocas',
  'yellow',
  1
);

-- Demo: 12 jugadores distintos de la lista PLAYERS, semilla fija para que sea reproducible.
select setseed(0.06);

insert into public.scores (game_id, player, score, created_at)
select
  'rocas',
  p.name,
  5000 + floor(random() * 295001)::int,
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
