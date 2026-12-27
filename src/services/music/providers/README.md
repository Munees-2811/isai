# Music provider adapters

`searchMusicCatalogue()` is the provider-neutral entry point. It accepts category, language, genre, offset, and limit options. Adapters return `CatalogSong`, `CatalogArtist`, `CatalogAlbum`, and `CatalogPlaylist` objects, with `playableAudioUrl` only when the adapter can establish a permitted stream. The app never downloads or saves provider audio.

## Providers

- **Audius:** public read API, optional `EXPO_PUBLIC_AUDIUS_API_KEY` (Audius documents the API key as safe for client use; bearer tokens remain server-only). The adapter uses Audius stream endpoints for public tracks and leaves gated tracks unavailable.
- **Jamendo:** set `EXPO_PUBLIC_JAMENDO_CLIENT_ID` to a read-only application ID. The adapter returns audio only when Jamendo reports `audiodownload_allowed` and a Creative Commons license URL. Confirm the app's Jamendo plan and the specific track license before commercial use.
- **MusicBrainz:** requires `EXPO_PUBLIC_MUSIC_PROVIDER_PROXY_URL`. The server must apply a descriptive MusicBrainz User-Agent, serialize requests to no more than one per second, cache only metadata, and translate its API response to the normalized JSON below. A client request is never sent without that proxy.
- **iTunes:** public discovery in the India storefront. Previews are disabled by default. `createITunesProvider({ enablePromotionalPreviews: true })` is only for a UI that places Apple's approved store badge next to the preview, links directly to the matching store item, attributes it as provided courtesy of iTunes, streams without saving/caching it, and uses it only to promote that item. Search results in the current UI link to Apple Music and do not play preview audio or render Apple artwork.

The memory cache currently applies only to normalized MusicBrainz metadata for five minutes. Keep the proxy limited to core metadata unless the deployment has separately reviewed MusicBrainz supplementary-data licensing. It never caches audio URLs or audio bytes. iTunes and Jamendo results are not cached.

## MusicBrainz proxy response contract

`GET {proxy}/search?provider=musicbrainz&entity=recording|artist|release&query=...&limit=20` returns any of:

```json
{
  "songs": [{ "id": "musicbrainz:<id>", "provider": "musicbrainz", "providerId": "<id>", "title": "...", "artistName": "...", "isPlayable": false }],
  "artists": [{ "id": "musicbrainz:<id>", "provider": "musicbrainz", "providerId": "<id>", "name": "...", "genres": [] }],
  "albums": []
}
```

`GET {proxy}/album?provider=musicbrainz&id=<release-id>` returns `{ "album": CatalogAlbum }`. Keep `playableAudioUrl` unset: MusicBrainz is metadata, not a streaming provider. Add provider-specific backend adapters behind this contract as further licensed sources are approved.
