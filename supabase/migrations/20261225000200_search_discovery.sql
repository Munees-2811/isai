create table if not exists public.search_history (
  user_id uuid not null references public.profiles (id) on delete cascade,
  normalized_query text not null,
  display_query text not null,
  last_searched_at timestamptz not null default now(),
  search_count integer not null default 1 check (search_count > 0),
  primary key (user_id, normalized_query)
);

create index if not exists search_history_user_recent_idx
  on public.search_history (user_id, last_searched_at desc);

create table if not exists public.trending_searches (
  normalized_query text primary key,
  display_query text not null,
  search_count bigint not null default 0 check (search_count >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists trending_searches_popularity_idx
  on public.trending_searches (search_count desc, updated_at desc);

alter table public.search_history enable row level security;
alter table public.trending_searches enable row level security;

create policy "users read own search history" on public.search_history
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "users record own searches" on public.search_history
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "users update own search history" on public.search_history
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "users clear own search history" on public.search_history
  for delete to authenticated using ((select auth.uid()) = user_id);
create policy "authenticated users read trending searches" on public.trending_searches
  for select to authenticated using (true);

grant select, insert, update, delete on public.search_history to authenticated;
grant select on public.trending_searches to authenticated;
