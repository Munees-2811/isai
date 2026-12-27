-- ISAI listener and catalogue schema. Run with Supabase SQL Editor or Supabase CLI.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Listener',
  avatar_url text,
  preferred_language text not null default 'Tamil',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.artists (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  provider_artist_id text not null,
  name text not null,
  bio text,
  image_url text,
  genres text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (provider, provider_artist_id)
);

create table if not exists public.albums (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid references public.artists (id) on delete set null,
  provider text not null,
  provider_album_id text not null,
  title text not null,
  artwork_url text,
  release_date date,
  created_at timestamptz not null default now(),
  unique (provider, provider_album_id)
);

create table if not exists public.songs (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid references public.artists (id) on delete set null,
  album_id uuid references public.albums (id) on delete set null,
  provider text not null,
  provider_song_id text not null,
  title text not null,
  language text not null,
  genre text,
  duration_seconds integer not null check (duration_seconds > 0),
  audio_url text,
  artwork_url text,
  release_date date,
  created_at timestamptz not null default now(),
  unique (provider, provider_song_id)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  artwork_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  description text not null default '',
  artwork_url text,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.playlist_songs (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  position integer not null check (position >= 0),
  added_at timestamptz not null default now(),
  primary key (playlist_id, song_id),
  unique (playlist_id, position)
);

create table if not exists public.favourites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, song_id)
);

create table if not exists public.listening_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  song_id uuid not null references public.songs (id) on delete cascade,
  listened_at timestamptz not null default now(),
  progress_seconds integer not null default 0 check (progress_seconds >= 0),
  completed boolean not null default false
);

create index if not exists albums_artist_id_idx on public.albums (artist_id);
create index if not exists songs_artist_id_idx on public.songs (artist_id);
create index if not exists songs_album_id_idx on public.songs (album_id);
create index if not exists songs_language_idx on public.songs (language);
create index if not exists songs_title_search_idx on public.songs using gin (to_tsvector('simple', title));
create index if not exists playlists_user_updated_idx on public.playlists (user_id, updated_at desc);
create index if not exists playlist_songs_song_idx on public.playlist_songs (song_id);
create index if not exists favourites_user_created_idx on public.favourites (user_id, created_at desc);
create index if not exists history_user_listened_idx on public.listening_history (user_id, listened_at desc);
create index if not exists history_song_idx on public.listening_history (song_id);

create or replace function public.isai_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.isai_touch_updated_at();
drop trigger if exists playlists_touch_updated_at on public.playlists;
create trigger playlists_touch_updated_at before update on public.playlists
for each row execute function public.isai_touch_updated_at();

create or replace function public.isai_create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, preferred_language)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1), 'Listener'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'preferred_language'), ''), 'Tamil')
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists isai_auth_user_created on auth.users;
create trigger isai_auth_user_created after insert on auth.users
for each row execute function public.isai_create_profile();

alter table public.profiles enable row level security;
alter table public.artists enable row level security;
alter table public.albums enable row level security;
alter table public.songs enable row level security;
alter table public.categories enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.favourites enable row level security;
alter table public.listening_history enable row level security;

-- Every authenticated listener receives the same read-only catalogue access.
create policy "authenticated users read artists" on public.artists for select to authenticated using (true);
create policy "authenticated users read albums" on public.albums for select to authenticated using (true);
create policy "authenticated users read songs" on public.songs for select to authenticated using (true);
create policy "authenticated users read categories" on public.categories for select to authenticated using (true);

create policy "users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "users update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "users read own playlists" on public.playlists for select to authenticated using ((select auth.uid()) = user_id);
create policy "users create own playlists" on public.playlists for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users update own playlists" on public.playlists for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users delete own playlists" on public.playlists for delete to authenticated using ((select auth.uid()) = user_id);

create policy "users read songs in own playlists" on public.playlist_songs for select to authenticated
using (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())));
create policy "users add songs to own playlists" on public.playlist_songs for insert to authenticated
with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())));
create policy "users update songs in own playlists" on public.playlist_songs for update to authenticated
using (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())))
with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())));
create policy "users remove songs from own playlists" on public.playlist_songs for delete to authenticated
using (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())));

create policy "users read own favourites" on public.favourites for select to authenticated using ((select auth.uid()) = user_id);
create policy "users add own favourites" on public.favourites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users remove own favourites" on public.favourites for delete to authenticated using ((select auth.uid()) = user_id);

create policy "users read own listening history" on public.listening_history for select to authenticated using ((select auth.uid()) = user_id);
create policy "users add own listening history" on public.listening_history for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users update own listening history" on public.listening_history for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "users delete own listening history" on public.listening_history for delete to authenticated using ((select auth.uid()) = user_id);

grant select on public.artists, public.albums, public.songs, public.categories to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.playlists to authenticated;
grant select, insert, update, delete on public.playlist_songs to authenticated;
grant select, insert, delete on public.favourites to authenticated;
grant select, insert, update, delete on public.listening_history to authenticated;
