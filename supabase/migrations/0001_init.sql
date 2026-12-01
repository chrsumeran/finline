-- Betta app schema (Supabase / Postgres)
-- Trait values are plain text; the trait library in app code is the source of truth.

-- ---------- Fish ----------
create table fish (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  sex         text not null default 'unknown' check (sex in ('male','female','unknown')),
  status      text not null default 'active' check (status in ('active','sold','deceased','culled')),

  -- Confirmed traits (entered by you or approved from AI tags)
  tail_type   text,                          -- halfmoon, super_delta, delta, veiltail, crowntail...
  fin_length  text check (fin_length in ('long','short')),
  double_tail boolean not null default false,
  color       text,                          -- steel_blue, royal_blue, turquoise, red, black...
  pattern     text,                          -- solid, bicolor, butterfly, marble, koi, dragon...
  carries     text[] not null default '{}',  -- hidden genes, e.g. {double_tail}

  -- Origin: spawn_id for fish you bred (parents come from the spawn), source for bought fish
  spawn_id    uuid,
  source      text,
  birth_date  date,
  notes       text,
  created_at  timestamptz not null default now()
);

-- ---------- Spawns (planned pairings are spawns with status 'planned') ----------
create table spawns (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  sire_id          uuid not null references fish(id),
  dam_id           uuid not null references fish(id),
  status           text not null default 'planned' check (status in
                     ('planned','conditioning','spawned','hatched','free_swimming','growing_out','done','failed')),
  spawned_on       date,
  hatched_on       date,
  free_swimming_on date,
  male_removed_on  date,
  fry_count        int,
  notes            text,
  created_at       timestamptz not null default now()
);

alter table fish
  add constraint fish_spawn_fk foreign key (spawn_id) references spawns(id) on delete set null;

-- ---------- Photos ----------
create table photos (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  fish_id      uuid not null references fish(id) on delete cascade,
  storage_path text not null,             -- fish-photos/{user_id}/{fish_id}/{uuid}.jpg
  taken_at     timestamptz not null default now(),
  ai_tags      jsonb,                     -- raw Sonnet suggestion, kept for history
  ai_model     text,
  reviewed     boolean not null default false,
  created_at   timestamptz not null default now()
);

-- ---------- Care logs (water changes, feeding, health, notes) ----------
create table care_logs (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  fish_id   uuid references fish(id) on delete cascade,  -- null = general / whole setup
  kind      text not null check (kind in ('water_change','feeding','health','note')),
  note      text,
  logged_at timestamptz not null default now()
);

-- ---------- Reminders + web push ----------
create table reminders (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users on delete cascade,
  spawn_id uuid references spawns(id) on delete cascade,
  title    text not null,
  due_at   timestamptz not null,
  sent_at  timestamptz,
  done_at  timestamptz
);
create index reminders_unsent_idx on reminders (due_at) where sent_at is null;

create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);

-- ---------- Row level security: you only see your own rows ----------
do $$
declare t text;
begin
  foreach t in array array['fish','spawns','photos','care_logs','reminders','push_subscriptions'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------- Storage: private bucket, files under {user_id}/... ----------
insert into storage.buckets (id, name, public) values ('fish-photos', 'fish-photos', false);

create policy "own photos" on storage.objects for all
  using (bucket_id = 'fish-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'fish-photos' and (storage.foldername(name))[1] = auth.uid()::text);
