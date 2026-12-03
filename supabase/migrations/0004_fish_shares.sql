-- Share links: a fish its owner has shared can be seen by anyone with the link, read only.
-- One link per fish. Turning sharing off deletes the row; sharing again makes a new token, so an
-- old link stays dead.

create table fish_shares (
  fish_id    uuid primary key references fish(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  -- Random and long enough not to be guessed: the link is the only key.
  token      text not null unique check (length(token) >= 22),
  created_at timestamptz not null default now()
);

alter table fish_shares enable row level security;

-- Only your own fish can be shared, and only you see or remove its link.
create policy "own shares" on fish_shares for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from fish where fish.id = fish_id and fish.user_id = auth.uid())
  );

-- What a share link shows: the fish's name, sex, traits and birth date, its parents when bred
-- here, and its photos' storage paths, newest first. Notes, status, care logs and spawns stay
-- private. Runs as its owner, so it works signed out; it returns null for an unknown token.
create function shared_fish(share_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', f.id,
    'name', f.name,
    'sex', f.sex,
    'tail_type', f.tail_type,
    'fin_length', f.fin_length,
    'double_tail', f.double_tail,
    'color', f.color,
    'pattern', f.pattern,
    'birth_date', f.birth_date,
    'parents', (
      select jsonb_build_object(
        'sire', jsonb_build_object('name', sire.name, 'tail_type', sire.tail_type, 'color', sire.color, 'pattern', sire.pattern),
        'dam', jsonb_build_object('name', dam.name, 'tail_type', dam.tail_type, 'color', dam.color, 'pattern', dam.pattern)
      )
      from public.spawns sp
      join public.fish sire on sire.id = sp.sire_id
      join public.fish dam on dam.id = sp.dam_id
      where sp.id = f.spawn_id
    ),
    'photos', coalesce((
      select jsonb_agg(p.storage_path order by p.taken_at desc)
      from public.photos p
      where p.fish_id = f.id
    ), '[]'::jsonb)
  )
  from public.fish_shares s
  join public.fish f on f.id = s.fish_id
  where s.token = share_token
$$;

revoke all on function shared_fish(text) from public;
grant execute on function shared_fish(text) to anon, authenticated;

-- Whether a stored photo belongs to a shared fish. Runs as its owner, past the photos' RLS.
create function is_shared_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.photos p
    join public.fish_shares s on s.fish_id = p.fish_id
    where p.storage_path = object_name
  )
$$;

revoke all on function is_shared_photo(text) from public;
grant execute on function is_shared_photo(text) to anon, authenticated;

-- Anyone may read (and so sign links to) the photos of a shared fish, and nothing else.
create policy "shared photos" on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'fish-photos' and public.is_shared_photo(name));
