# Roadmap

Where the library stands, what gets added next, and how to add it. Update this file when a step finishes or the order changes. [Architecture](architecture.md) describes how the system works today; [the authoring guide](widget-guide.md) has the file-level rules.

## Where things stand

The tooling is complete for anonymous browsing, customization, copying, and downloading: one Rust packager, one QML generator, and a browser-free `make check` that discovers every widget. Rust owns source discovery and emits a local source index for frontend authoring tools; production output contains no source index.

All seven families have native QML exports. They include Quick notes, Player, Glyphs, Interactive art, Sliders, Storage, and Threads. [Drive storage](../widgets/storage/drive/README.md) displays Linux filesystem counters, on-demand folder measurements and 30 days of local history. The Sliders family preserves the supplied Comb, Slats, Stipple Blade, Weave, Louvers, Membrane, Braid, Fuse, Lattice, Field, and Interference designs as separate controls. At the owner's request, the Lockscreens family was retired from the site and catalog. Its sources, including local preview edits, are archived outside this repository. The glyph designs extracted from that family remain available with their existing IDs and settings keys. [The inventory](widget-inventory.md) has the counts.

[Threads](../widgets/threads/README.md) includes File Map, Search Trails, Audio Routing, Workspace Orbit, Process Tree, Review Map and Sumi Koi. Workspace Orbit moves windows between Hyprland workspaces. Process Tree displays application branches and lets you pause supported processes. Review Map tracks checked and flagged changes in a diff. Sumi Koi holds three text clips on paper fish.

[Storage](../widgets/storage/README.md) also includes Cache Sweep and Snapshot Stack. Cache Sweep reads file ages in recognized cache directories and previews a cleanup. Snapshot Stack tracks changes to a user-selected text file and restores separate copies.

[Fish murmuration](../widgets/interactive-art/fish-murmuration/README.md) draws its animation in shared browser and Qt code with pointer interaction, adjustable speed, and native QML export. It is included in production builds. The supplied video is kept only as a private reference outside the repository.

[Sea turtle](../widgets/interactive-art/sea-turtle/README.md) has a native Quickshell export and a browser preview sharing its swimming, skeleton, and vector pigment data. It is included in production builds, with the reference-derived artwork notice retained in its preview bundle and native export. Desktop overlay integration remains future work. At the owner's request, the earlier Tidal turtle and Skeleton studies are kept outside this repository and are not included in previews or builds.

The public Svelte 5 frontend follows the Chaldea-Final and Chaldea Components Figma pages. It includes the modular homepage, family directory with expandable phone folders, searchable masonry library, grouped customization controls, and file-by-file export. The phone homepage follows Home v2 on Chaldea-Final. It is the only frontend in both development and production, using Rust-packaged catalogs and revisions. The original vanilla backend preview UI has been removed. Bun runs Vite, Svelte diagnostics, and the shared unit tests.

The site is hosted on Vercel at [chaldea.vercel.app](https://chaldea.vercel.app), with fluid selection and customization controls. Live previews show the block loader while starting. The native Vercel build runs project checks before publishing pushes to `main` independently of package releases. A cumulative manifest retains every published widget revision and hashed application asset across updates. [Publishing](publishing.md) records deployment evidence and Git integration setup.

At the owner's request, Vercel production builds now include Web Analytics for visitors and page views. Search text and customization values are excluded; local and preview builds do not collect analytics.

Search discovery now includes a static homepage rendered from the same Svelte components, page descriptions and canonical URLs, WebSite metadata, and a sitemap generated from the published catalog. Library and widget views still require JavaScript. After deployment, Search Console submission and indexing inspection remain manual steps in [publishing](publishing.md#search-discovery).

## Next, in order

1. **Preserve published URLs.** The 1.0.0 revision URLs are public. Keep existing revision bytes and IDs when changing layouts, packaging, or contracts; incompatible formats need a migration.
2. **Verify recovery and device performance.** Automatic Git deployments are working. Practice rollback with retained revisions. Expand the initial browser and HTTP checks into representative device measurements, following [the publication requirements](publishing.md).
3. **Add new designs** only on the owner's request, each as its own widget entry.

## Adding to the library

Keep one entry per approved design. Artwork, background, and motion variations remain settings within that entry. Restoring a retired family requires an owner request.

| Addition | What to do |
| --- | --- |
| A design in an existing family | Create its folder with `widget.json`, preview, thumbnail, README, and the files unique to it. Declare the family helpers it uses; they resolve from the category's `_shared/`. |
| The first native export in a family | Keep every file in the widget folder. Write the category `README.md`. |
| The second export needing the same file | Move the file to the category's `_shared/` once it is byte-identical in both. Never share a file that differs. |
| A refinement to a shared component | Copy the file into `quick-notes/refined/` (or the widget being refined) and change the copy. Move it back to `_shared/` only when the owner approves the rollout. |
| A setting | Use the five existing types. Bind it in the preview and in a QML template. Use a plain camelCase key; the `s0…` prefixes on imported settings stay as they are. |
| A setting type or definition field | Change `schemas/`, `backend/src/content.rs` and `validate.rs`, the frontend `catalog/contracts.ts`, `customizer/settings.ts`, and `generator/index.ts`, and `schemas/fixtures/` together, so Rust and the browser keep agreeing. Keep `shared_inputs` in `chaldea.toml` current if generator dependencies move. |
| A source-layout convenience | Implement discovery and resolution in `backend/src/content.rs`. Rust emits the local source index in `backend/src/build.rs`; keep `schemas/source-index.schema.json` and its frontend consumer in agreement if authoring metadata changes. Frontend scripts read that index and packaged revisions. |

A widget's ID is its folder path under `widgets/` with each `/` replaced by `-`: `widgets/player/matrix/` is `player-matrix`. Choose it when the widget is created and keep it if the folder later moves. Retained archive entries keep their existing IDs when ported, including entries moved from Lockscreens to Glyphs. IDs and setting keys are public identities and do not change.

After any change, `make check` must pass. Inspect a changed preview in `make dev`, and a changed export in an isolated Quickshell configuration, before calling it done.

## Deferred, and what would start each

| Deferred | Start when |
| --- | --- |
| Accounts, saved presets, creator uploads | The owner requests them. Uploads also need a separate credential-free preview origin. |
| Watching widget sources | Rerunning `make content` by hand becomes disruptive. |
| Incremental packaging or server-side search | A measurement shows the full rebuild or the catalog is too slow. |
| Sharing a study's `preview/demo.js` | A study is next ported. In several studies, sibling designs differ only in the line that selects the design; that line would move to a per-widget file first, with the owner's approval. |
