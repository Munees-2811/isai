# ISAI Supabase setup

## Configure the app

Set these local environment variables (the repository's `.env` is gitignored):

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

Only a publishable/anon key belongs in a mobile app. Never add a `service_role` or secret key to `.env`, app config, source, or a client build.

## Apply the database migration

Apply migrations in order:

1. `migrations/20261225000100_isai_music_schema.sql`
2. `migrations/20261225000200_search_discovery.sql`
3. `migrations/20261225000300_personal_library.sql`

For an existing hosted project, open **Supabase Dashboard → SQL Editor**, paste the migration, and run it. Alternatively, from a machine with Supabase CLI linked to the project, run:

```sh
supabase link --project-ref <project-ref>
supabase db push
```

Then restart Expo/Metro to reload `.env`. New signups automatically receive a `profiles` row through the Auth trigger. The app's auth flow remains email/password; no privileged key is used.

For password recovery links, add `isai://reset-password` to **Authentication → URL Configuration → Redirect URLs** in the Supabase dashboard. The app scheme `isai` is configured in `app.json`; installed builds are required for a stable native password-recovery callback.

## Verify connectivity

After applying the migration, sign in to the app and run `checkSupabaseConnectivity()` from `@/services/supabase`; it performs an authenticated read against `categories` and resolves `true` on success. The song, artist, album, and category read methods are also exported from that module.

The mobile app can create and manage a user's playlists, playlist entries, favourites, and listening history through the exported service methods. RLS checks ownership with `auth.uid()` on every request. Catalogue tables are read-only to authenticated users. The migration intentionally does not seed catalogue rows: import records only through a music provider whose API terms and licenses authorize the intended display, streaming, and storage. Provider credentials and ingestion jobs belong on a trusted server/Edge Function, never in the app.

Search history is private per user. `trending_searches` is read-only to mobile clients and must be refreshed by a trusted backend/provider job; ISAI does not seed synthetic trending terms.
