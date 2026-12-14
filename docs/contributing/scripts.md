# Publish Chronicle archives and export map events

Install the locked dependencies from the repository root with
`pnpm install --frozen-lockfile`.


## Publish Studio archives and content indexes

**Publish content indexes and Chronicle archives** runs on content pushes to
`dev` and `production`. It reads `content/timeline/{locale}/*.mdx` and commits
`content/chronicals/{locale}.timeline`, `paths/{locale}.json` and
`paths/manifest.json`. The manifest hashes the Studio archives for offline packs.
The workflow supports `en`, `ar`, `bn` and `ur`.

Edit English place metadata to update map points across locales. Deleting an
English event removes that event from each regenerated archive. Its translation
files can be removed in the same change. [Timeline places](mdx-content.md#timeline-places)

Check translated place metadata with `pnpm sync-timeline-places`, then apply it
with `pnpm sync-timeline-places -- --write`. Events without a translation are
reported and skipped. `pnpm generate-timeline-places` writes the place inventory
to `output/places.md`.

Generate a local Studio archive with `pnpm generate-timeline-studio en`. Open
`Output/learnseerah-en.timeline` in Timelines Studio. Pass the locale you need.
The workflow passes `--publish` to write the public path.

After the merge to `dev`, wait for the workflow before testing the preview.
For an app release, set the content repository's `APP_VERSION` Actions variable
and run the workflow on the target branch to refresh the manifest.
[Publishing workflow](../../.github/workflows/update-paths.yml)

## Export events for the GeoJSON maps

Create `Output/` first. Then export event records for the chosen map.

```powershell
New-Item -ItemType Directory -Force -Path Output
pnpm generate-areas-geojson-data -l ar -r 571-610
pnpm generate-storymap-events-data -l ur -r 622-event-11-
```

- `generate-areas-geojson-data` writes `Output/geojson-{locale}-events.json`
  for the interactive map and highlights.
- `generate-storymap-events-data` writes
  `Output/storymap-{locale}-events.json` for the events map.

`-l` defaults to `ar`. `-r` accepts a year, event ID, or range. Examples
include `571`, `571-610`, `-610`, and `571-event-1-610-event-11`.
Review the records and merge the text into the corresponding GeoJSON.
Preserve the existing geometry, routes and highlight media.
