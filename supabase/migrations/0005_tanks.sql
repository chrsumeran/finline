-- Tanks: aquascapes planned in 3D. A tank's size, substrate and the wood, stone and plants placed
-- in it are one JSON document (`layout`), which the app checks before saving. A fish can be picked
-- to live in it, and swims there in the 3D view. A preview picture of each tank (WebP, or PNG
-- where the browser can't make WebP) is kept in the private photo bucket at
-- {user_id}/tanks/{tank_id}, under the existing "own photos" policy.

create table tanks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  fish_id    uuid references fish(id) on delete set null,
  layout     jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tanks_user_updated_idx on tanks (user_id, updated_at desc);

alter table tanks enable row level security;

-- Only your own tanks, and only your own fish can live in them.
create policy "own rows" on tanks for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (fish_id is null or exists (select 1 from fish where fish.id = fish_id and fish.user_id = auth.uid()))
  );
