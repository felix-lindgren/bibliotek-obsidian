# Bibliotek-DB for Obsidian

Search your [Bibliotek-DB](https://github.com/felix-lindgren/bibliotek-db) library from inside Obsidian, create book notes **on demand**, and insert links or citations.

## Features (v1)

- **Search** the library (live, debounced) and open or create a note for the one book you pick.
- **Insert link** to a book note (created only if it doesn't exist) or a **formatted citation** at the cursor (no note created).
- **Refresh existing notes**: updates the frontmatter of book notes that are already in your vault. It never creates notes, so a 3,000+ book library does not flood your vault. Only frontmatter is written — your note body and your own properties are never touched.

Not in v1: vault → API note sync, sidebar view, Libris lookups, bulk-creating notes for the whole catalog.

## Commands

| Command | What it does |
| --- | --- |
| Search book and open/create its note | Also available via the book ribbon icon |
| Search book and insert link to its note | Creates that one note if it doesn't exist |
| Search book and insert citation | Uses the citation template; no note is created |
| Refresh existing book notes from Bibliotek | Only books changed since the last refresh; never creates notes |
| Force refresh all existing book notes from Bibliotek | Re-fetches every book note in the vault; never creates notes |
| Refresh current book note from Bibliotek | Only available on notes with the book ID property |

### Keyboard shortcut

Obsidian plugins don't ship default hotkeys. Go to **Settings → Hotkeys**, search for `Bibliotek`, and assign a shortcut (e.g. `Cmd+Shift+B`) to **Bibliotek-DB: Search book and open/create its note** (and/or the insert link / insert citation commands).

## Template variables

`{{id}} {{title}} {{author}} {{isbn}} {{sab}} {{shelf}} {{subject}} {{other}}` — usable in the filename, note body and citation templates.

Notes are linked to books via a frontmatter property (default `bibliotek_id`).

## Authentication (Cloudflare Access)

In production the API sits behind Cloudflare Access, so the plugin authenticates with a **Service Token**:

1. Cloudflare Zero Trust → Access → Service Auth → create a service token. Copy the Client ID and Secret.
2. Add a policy with action **Service Auth** that includes this token to the Access application protecting `api-bibliotek.felix-lindgren.se`.
3. Enter the Client ID and Secret in the plugin settings and press **Test**.

The secret is stored in plain text in the plugin's `data.json` (inside your vault's `.obsidian/plugins/bibliotek-db/`). Exclude it from vault sync/sharing if that matters to you.

For local development run the API with `APP_ENV=dev`, set the base URL to `http://localhost:8000` and leave the credentials empty.

Requests use Obsidian's `requestUrl`, so CORS is not an issue and it works on mobile.

## Development

```bash
npm install
npm run dev      # watch build -> main.js
npm run build    # typecheck + production build
npm run deploy   # build + copy into your vault
```

### Deploying to your vault

Set the vault path in `.env` (gitignored) or as an environment variable:

```
VAULT_DIR="/path/to/your/vault"
```

`npm run deploy` builds and **copies** `main.js`, `manifest.json` and `styles.css` to `<vault>/.obsidian/plugins/bibliotek-db/`. Copy rather than symlink: iCloud-synced vaults don't handle symlinks well. After deploying, toggle the plugin off/on in Obsidian.

## Installing via BRAT

1. Publish a release (see below).
2. In Obsidian, install the BRAT plugin and use "Add beta plugin" with this repository's URL.

## Releasing

Pushing a tag triggers [`.github/workflows/release.yml`](.github/workflows/release.yml), which builds the plugin and publishes a GitHub Release with `main.js`, `manifest.json` and `styles.css` attached. The tag must equal the `version` in `manifest.json` exactly (no `v` prefix); the workflow fails otherwise.

First release (version is already `0.1.0`):

```bash
git tag 0.1.0
git push origin 0.1.0
```

Later releases (`.npmrc` makes npm create bare tags without `v`; the `version` script syncs `manifest.json` and `versions.json`):

```bash
npm version patch   # or minor / major
git push --follow-tags
```

BRAT then picks up the new release on desktop and mobile.
