# Flying Fist Games Website

Official multi-game studio website for **Flying Fist Games** (`flyingfistgames.com`), built as a zero-framework **Cloudflare Workers + Static Assets** site.

## Pages & Routes

| Route | Purpose |
| --- | --- |
| `/` | **Flying Fist Games** studio home, games catalog, and studio craft pillars |
| `/games/dribble-master` | Dedicated **Dribble Master** (`v1.0.0`) landing page, features, courts, and locker room |
| `/privacy` | Studio-wide Privacy Policy with per-game disclosures (`#dribble-master`) |
| `/support` | Studio Support contact, General & per-game FAQs (`#dribble-master`), and `#data-deletion` |
| `/press` | Studio Press Kit (`#studio`) and per-game press assets (`#dribble-master`) |
| `/get` | Smart User-Agent redirect for the featured game (`featuredGame` in `site.config.json`) |
| `/get/<slug>` | Smart User-Agent redirect for a specific game (e.g., `/get/dribble-master`) |
| `/health` | Worker health & per-game store status JSON endpoint |
| `404` | Custom styled 404 page |

## Single-File Configuration (`site.config.json`)

Edit `site.config.json` to update the domain, support email, or flip store badges from `"coming_soon"` to `"live"` after app review approval:

1. **Google Play**: Change `games.<slug>.stores.googlePlay.status` from `"coming_soon"` to `"live"`.
2. **Apple App Store**: Paste your numeric Apple App ID into `games.<slug>.stores.appStore.appleAppId` (e.g. `"1234567890"`) and set `status` to `"live"`. Running `npm run sync` normalizes the App Store URL automatically.
3. **Domain / Email**: Update `domain`, `siteUrl`, and `supportEmail` and run `npm run sync`.
   - Use `data-support-email` on elements whose visible text *is* the email address.
   - Use `data-support-mailto` on action buttons so `npm run sync` updates the `mailto:` target while preserving custom button labels.

## Adding a New Game

1. Add a new entry under `games.<new-slug>` in `site.config.json` (with `title`, `version`, `pagePath: "/games/<new-slug>"`, and `stores`).
2. Create `public/games/<new-slug>.html` using `public/games/dribble-master.html` as a template, with `<!-- STORE_BADGES:<new-slug>:START -->` / `<!-- STORE_BADGES:<new-slug>:END -->` markers.
3. Add a card in `public/index.html` under `#games` plus optional `#<new-slug>` sections on `/support`, `/privacy`, and `/press`, then run `npm run sync` (auto-updates `sitemap.xml`, HTML badges, canonical tags, and `/get/<new-slug>` routing).

## Commands

```powershell
# Sync site.config.json into static assets & sitemap
npm run sync

# Sync, regenerate Worker types, and type-check
npm run check

# Run automated tests
npm test

# Local dev server (http://127.0.0.1:8787)
npm run dev

# Remote edge preview
npm run dev:remote

# Verify bundle & assets without deploying
npm run deploy:dry-run

# Deploy to Cloudflare Workers
npm run deploy
```

You can also run any of these directly from VS Code **Run and Debug** via [.vscode/launch.json](.vscode/launch.json).

## Post-Deploy Checklist (Cloudflare Dashboard)

1. **Domain**: Register or add `flyingfistgames.com` to Cloudflare, then attach it under **Workers & Pages → `flying-fist-site` → Settings → Domains & Routes**.
2. **Support Email**: Enable **Cloudflare Email Routing** on `flyingfistgames.com` and forward `support@flyingfistgames.com` to your inbox.
3. **Store Forms**:
   - **Developer Website / Marketing URL**: `https://flyingfistgames.com`
   - **Dribble Master Game Page**: `https://flyingfistgames.com/games/dribble-master`
   - **Privacy Policy URL**: `https://flyingfistgames.com/privacy`
   - **Support URL**: `https://flyingfistgames.com/support`
   - **Data Deletion URL (Google Play Data Safety)**: `https://flyingfistgames.com/support#data-deletion`
