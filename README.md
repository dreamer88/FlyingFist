# Flying Fist Games Website

Official website for **Flying Fist Games** and **Dribble Master** (`v1.0.0`), built as a zero-framework **Cloudflare Workers + Static Assets** site.

## Pages & Routes

| Route | Purpose |
| --- | --- |
| `/` | Studio & **Dribble Master** landing page with dynamic Coming Soon / Live store badges |
| `/privacy` | Store-compliant Privacy Policy (no PII, anonymous D1 cloud saves, telemetry opt-out, IAP) |
| `/support` | Apple-compliant Support URL, FAQ, and `#data-deletion` (Google Play Data Safety) |
| `/press` | Indie Press Kit (fact sheet, copyable pitch, creator streaming note, downloadable art) |
| `/get` | Smart User-Agent redirect (`iOS` -> App Store, `Android` -> Google Play, fallback -> `/#download`) |
| `/health` | Worker health & store status JSON endpoint |
| `404` | Custom styled 404 page |

## Single-File Configuration (`site.config.json`)

Edit `site.config.json` to update the domain, support email, or flip store badges from `"coming_soon"` to `"live"` after app review approval:

1. **Google Play**: Change `stores.googlePlay.status` from `"coming_soon"` to `"live"`. The URL is already pre-filled from `com.dribblemaster.game`.
2. **Apple App Store**: Paste your numeric Apple App ID into `stores.appStore.appleAppId` (for example `"1234567890"`) and set `stores.appStore.status` to `"live"`. Running `npm run sync` (also triggered automatically before `dev`, `test`, and `deploy`) normalizes the App Store URL automatically.
3. **Domain / Email**: Update `domain`, `siteUrl`, and `supportEmail` and run `npm run sync` to update `robots.txt`, `sitemap.xml`, `public/assets/site-config.js`, and all HTML pages.

## Commands

```powershell
# Sync site.config.json into static assets
npm run sync

# Generate Cloudflare Worker binding types
npm run cf-typegen

# Type-check Worker source
npm run typecheck

# Run automated tests
npm test

# Local dev server (http://127.0.0.1:8787)
npm run dev

# Verify bundle & assets without deploying
npm run deploy:dry-run

# Deploy to Cloudflare Workers
npm run deploy
```

## Post-Deploy Checklist (Cloudflare Dashboard)

1. **Domain**: Register or add `flyingfistgames.com` to Cloudflare, then attach it under **Workers & Pages → `flying-fist-site` → Settings → Domains & Routes**.
2. **Support Email**: Enable **Cloudflare Email Routing** on `flyingfistgames.com` and forward `support@flyingfistgames.com` to your inbox.
3. **Store Forms**:
   - **Developer Website / Marketing URL**: `https://flyingfistgames.com`
   - **Privacy Policy URL**: `https://flyingfistgames.com/privacy`
   - **Support URL**: `https://flyingfistgames.com/support`
   - **Data Deletion URL (Google Play Data Safety)**: `https://flyingfistgames.com/support#data-deletion`
