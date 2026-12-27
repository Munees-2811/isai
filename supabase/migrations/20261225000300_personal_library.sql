-- Allow listeners to save provider-backed metadata without making the
-- shared music catalogue writable from the mobile app.

alter table public.playlist_songs drop constraint if exists playlist_songs_pkey;
alter table public.playlist_songs alter column song_id drop not null;
alter table public.playlist_songs add column if not exists id uuid default gen_random_uuid();
alter table public.playlist_songs add column if not exists provider text;
alter table public.playlist_songs add column if not exists provider_song_id text;
alter table public.playlist_songs add column if not exists title text;
alter table public.playlist_songs add column if not exists artist_name text;
alter table public.playlist_songs add column if not exists album_title text;
alter table public.playlist_songs add column if not exists language text;
alter table public.playlist_songs add column if not exists genre text;
alter table public.playlist_songs add column if not exists release_date date;
alter table public.playlist_songs add column if not exists artwork_url text;
alter table public.playlist_songs add column if not exists duration_seconds integer;
alter table public.playlist_songs alter column id set not null;
alter table public.playlist_songs add constraint playlist_songs_pkey primary key (id);
alter table public.playlist_songs add constraint playlist_songs_track_reference_check check (
  (song_id is not null and provider_song_id is null) or
  (song_id is null and provider is not null and provider_song_id is not null and title is not null)
);
create unique index if not exists playlist_songs_catalogue_song_unique
  on public.playlist_songs (playlist_id, song_id);
create unique index if not exists playlist_songs_provider_song_unique
  on public.playlist_songs (playlist_id, provider, provider_song_id);

alter table public.favourites drop constraint if exists favourites_pkey;
alter table public.favourites alter column song_id drop not null;
alter table public.favourites add column if not exists id uuid default gen_random_uuid();
alter table public.favourites add column if not exists provider text;
alter table public.favourites add column if not exists provider_song_id text;
alter table public.favourites add column if not exists title text;
alter table public.favourites add column if not exists artist_name text;
alter table public.favourites add column if not exists album_title text;
alter table public.favourites add column if not exists language text;
alter table public.favourites add column if not exists genre text;
alter table public.favourites add column if not exists release_date date;
alter table public.favourites add column if not exists artwork_url text;
alter table public.favourites add column if not exists duration_seconds integer;
alter table public.favourites alter column id set not null;
alter table public.favourites add constraint favourites_pkey primary key (id);
alter table public.favourites add constraint favourites_track_reference_check check (
  (song_id is not null and provider_song_id is null) or
  (song_id is null and provider is not null and provider_song_id is not null and title is not null)
);
create unique index if not exists favourites_catalogue_song_unique
  on public.favourites (user_id, song_id);
create unique index if not exists favourites_provider_song_unique
  on public.favourites (user_id, provider, provider_song_id);

create table if not exists public.favourite_artists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  artist_id uuid references public.artists (id) on delete cascade,
  provider text,
  provider_artist_id text,
  name text not null,
  image_url text,
  created_at timestamptz not null default now(),
  constraint favourite_artists_reference_check check (
    (artist_id is not null and provider_artist_id is null) or
    (artist_id is null and provider is not null and provider_artist_id is not null)
  )
);
create unique index if not exists favourite_artists_catalogue_unique
  on public.favourite_artists (user_id, artist_id);
create unique index if not exists favourite_artists_provider_unique
  on public.favourite_artists (user_id, provider, provider_artist_id);
create index if not exists favourite_artists_user_created_idx
  on public.favourite_artists (user_id, created_at desc);

alter table public.listening_history alter column song_id drop not null;
alter table public.listening_history add column if not exists provider text;
alter table public.listening_history add column if not exists provider_song_id text;
alter table public.listening_history add column if not exists title text;
alter table public.listening_history add column if not exists artist_name text;
alter table public.listening_history add column if not exists album_title text;
alter table public.listening_history add column if not exists language text;
alter table public.listening_history add column if not exists genre text;
alter table public.listening_history add column if not exists release_date date;
alter table public.listening_history add column if not exists artwork_url text;
alter table public.listening_history add constraint listening_history_track_reference_check check (
  (song_id is not null and provider_song_id is null) or
  (song_id is null and provider is not null and provider_song_id is not null and title is not null)
);

alter table public.favourite_artists enable row level security;
create policy "users read own favourite artists" on public.favourite_artists
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "users add own favourite artists" on public.favourite_artists
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users remove own favourite artists" on public.favourite_artists
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy "users update own favourite artists" on public.favourite_artists
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "users update own favourites" on public.favourites
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.favourite_artists to authenticated;
grant update on public.favourites to authenticated;

create or replace function public.isai_reorder_playlist_songs(p_playlist_id uuid, p_item_ids uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_item_count bigint;
  v_offset integer;
begin
  if p_item_ids is null then
    raise exception 'Playlist item order is required';
  end if;
  if not exists (
    select 1 from public.playlists p
    where p.id = p_playlist_id and p.user_id = (select auth.uid())
  ) then
    raise exception 'Playlist not found or not owned by this user';
  end if;

  select count(*) into v_item_count from public.playlist_songs ps where ps.playlist_id = p_playlist_id;
  if cardinality(p_item_ids) <> v_item_count
    or cardinality(p_item_ids) <> (select count(distinct item_id) from unnest(p_item_ids) as ids(item_id))
    or exists (
      select 1 from public.playlist_songs ps
      where ps.playlist_id = p_playlist_id and not (ps.id = any(p_item_ids))
    ) then
    raise exception 'Reorder must contain every playlist item exactly once';
  end if;

  v_offset := v_item_count::integer + coalesce((
    select max(ps.position) from public.playlist_songs ps where ps.playlist_id = p_playlist_id
  ), 0) + 1;
  update public.playlist_songs ps
    set position = ps.position + v_offset
    where ps.playlist_id = p_playlist_id;
  update public.playlist_songs ps
    set position = ordered.position - 1
    from unnest(p_item_ids) with ordinality as ordered(item_id, position)
    where ps.playlist_id = p_playlist_id and ps.id = ordered.item_id;
end;
$$;
grant execute on function public.isai_reorder_playlist_songs(uuid, uuid[]) to authenticated;

-- Realtime broadcasts still run through each table's RLS policies.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'playlists') then
      alter publication supabase_realtime add table public.playlists;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'playlist_songs') then
      alter publication supabase_realtime add table public.playlist_songs;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'favourites') then
      alter publication supabase_realtime add table public.favourites;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'favourite_artists') then
      alter publication supabase_realtime add table public.favourite_artists;
    end if;
  end if;
end;
$$;
