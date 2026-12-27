import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT_DIR, "site.config.json");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const GAMES_DIR = path.join(PUBLIC_DIR, "games");

const VALID_STATUSES = new Set(["live", "coming_soon", "hidden"]);
const PLACEHOLDER_APPLE_ID = "id0000000000";

const STORE_ICONS = {
  appStore: `<svg class="store-badge-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.05.62-2.71 1.4-.59.68-1.11 1.79-.97 2.84 1.03.08 2.09-.52 2.72-1.3z"/></svg>`,
  googlePlay: `<svg class="store-badge-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="#34A853" d="M3.61 1.814L13.793 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .61-.92z"/><path fill="#4285F4" d="M17.229 8.564L13.793 12l3.436 3.436 3.879-2.208c.689-.393.689-1.063 0-1.456l-3.879-2.208z"/><path fill="#FBBC05" d="M3.61 1.814L13.793 12l3.436-3.436L4.918 1.564c-.47-.267-.976-.162-1.308.25z"/><path fill="#EA4335" d="M13.793 12L3.61 22.186c.332.412.838.517 1.308.25l12.311-7L13.793 12z"/></svg>`,
  itchIo: `<svg class="store-badge-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3L4 8.5v7L12 21l8-5.5v-7L12 3zm0 2.4l5.6 3.85L12 13.1 6.4 9.25 12 5.4zm-6 5.65l5 3.44v4.31l-5-3.44v-4.31zm12 0v4.31l-5 3.44v-4.31l5-3.44z"/></svg>`,
  webDemo: `<svg class="store-badge-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-2 14.5v-9l6.5 4.5-6.5 4.5z"/></svg>`,
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function isValidLiveUrl(url) {
  if (typeof url !== "string" || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && !trimmed.includes(PLACEHOLDER_APPLE_ID);
  } catch {
    return false;
  }
}

export function loadAndNormalizeConfig(configPath = CONFIG_PATH) {
  const raw = fs.readFileSync(configPath, "utf8");
  const config = JSON.parse(raw);

  if (!config.domain || !config.siteUrl || !config.supportEmail) {
    throw new Error("site.config.json must define domain, siteUrl, and supportEmail.");
  }

  config.siteUrl = String(config.siteUrl).replace(/\/+$/, "");

  if (!config.games || typeof config.games !== "object" || Object.keys(config.games).length === 0) {
    throw new Error("site.config.json must define a non-empty games object.");
  }
  if (!config.featuredGame || !config.games[config.featuredGame]) {
    throw new Error(
      `site.config.json featuredGame "${config.featuredGame}" does not match a key in games.`
    );
  }

  for (const [slug, game] of Object.entries(config.games)) {
    const stores = game.stores ?? {};
    if (stores.appStore && typeof stores.appStore.appleAppId === "string") {
      const digits = stores.appStore.appleAppId.trim().replace(/^id/i, "");
      if (digits) {
        if (!/^\d+$/.test(digits)) {
          throw new Error(
            `Invalid games.${slug}.stores.appStore.appleAppId "${stores.appStore.appleAppId}" — expected digits only.`
          );
        }
        stores.appStore.url = `https://apps.apple.com/app/${slug}/id${digits}`;
      }
    }

    for (const [key, store] of Object.entries(stores)) {
      if (!VALID_STATUSES.has(store.status)) {
        throw new Error(
          `Invalid status "${store.status}" for games.${slug}.stores.${key}. Expected one of: live, coming_soon, hidden.`
        );
      }
      if (store.status === "live" && !isValidLiveUrl(store.url)) {
        throw new Error(
          `games.${slug}.stores.${key} is marked "live" but has an invalid or placeholder URL: "${store.url}".`
        );
      }
    }
  }

  return config;
}

export function renderStoreBadgesHtml(storesOrGame) {
  const stores =
    storesOrGame && typeof storesOrGame === "object" && "stores" in storesOrGame
      ? storesOrGame.stores ?? {}
      : storesOrGame ?? {};

  const order = ["appStore", "googlePlay", "itchIo", "webDemo"];
  const lines = [];

  for (const key of order) {
    const store = stores[key];
    if (!store || store.status === "hidden") continue;

    const icon = STORE_ICONS[key] ?? "";
    const sublabel = escapeHtml(store.sublabel ?? "");
    const label = escapeHtml(store.label ?? key);

    if (store.status === "live") {
      const isExternal = /^https?:\/\//i.test(store.url);
      const extAttrs = isExternal ? ` target="_blank" rel="noopener noreferrer"` : "";
      lines.push(
        `<a class="store-badge" href="${escapeHtml(store.url)}"${extAttrs} aria-label="${sublabel} ${label}">` +
          `${icon}` +
          `<span class="store-badge-text">` +
            `<span class="store-badge-sub">${sublabel}</span>` +
            `<span class="store-badge-label">${label}</span>` +
          `</span>` +
        `</a>`
      );
    } else {
      lines.push(
        `<div class="store-badge is-coming-soon" aria-disabled="true" title="${label} (Coming Soon)">` +
          `<span class="store-badge-pill">Coming Soon</span>` +
          `${icon}` +
          `<span class="store-badge-text">` +
            `<span class="store-badge-sub">${sublabel}</span>` +
            `<span class="store-badge-label">${label}</span>` +
          `</span>` +
        `</div>`
      );
    }
  }

  return lines.join("\n              ");
}

function discoverGamePages() {
  if (!fs.existsSync(GAMES_DIR)) return [];
  return fs
    .readdirSync(GAMES_DIR)
    .filter((file) => file.endsWith(".html"))
    .sort()
    .map((file) => {
      const slug = file.replace(/\.html$/i, "");
      return [path.join("games", file), `/games/${slug}`];
    });
}

function updateHtmlFile(filePath, config, canonicalPath) {
  if (!fs.existsSync(filePath)) return false;
  let html = fs.readFileSync(filePath, "utf8");
  const original = html;

  // Replace per-game store badge blocks: <!-- STORE_BADGES:<slug>:START -->...<!-- STORE_BADGES:<slug>:END -->
  html = html.replace(
    /<!-- STORE_BADGES:([a-z0-9-]+):START -->[\s\S]*?<!-- STORE_BADGES:\1:END -->/g,
    (match, slug) => {
      const game = config.games[slug];
      if (!game) return match;
      const badgeHtml = renderStoreBadgesHtml(game);
      return `<!-- STORE_BADGES:${slug}:START -->\n              ${badgeHtml}\n              <!-- STORE_BADGES:${slug}:END -->`;
    }
  );

  // Legacy fallback marker renders featured game
  const featuredGame = config.games[config.featuredGame];
  if (featuredGame) {
    const featuredBadgeHtml = renderStoreBadgesHtml(featuredGame);
    html = html.replace(
      /<!-- STORE_BADGES:START -->[\s\S]*?<!-- STORE_BADGES:END -->/g,
      `<!-- STORE_BADGES:START -->\n              ${featuredBadgeHtml}\n              <!-- STORE_BADGES:END -->`
    );
  }

  const canonicalUrl = `${config.siteUrl}${canonicalPath}`;
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`
  );

  // Sync [data-site-domain] text
  html = html.replace(
    /(<[^>]*data-site-domain[^>]*>)[^<]*(<\/[^>]+>)/g,
    `$1${escapeHtml(config.domain)}$2`
  );

  // Sync [data-support-email] text and mailto href (only for elements whose label IS the email)
  html = html.replace(
    /(<[^>]*data-support-email[^>]*>)[^<]*(<\/[^>]+>)/g,
    `$1${escapeHtml(config.supportEmail)}$2`
  );
  html = html.replace(
    /(<a\b[^>]*data-support-email[^>]*href=")mailto:[^"?]*([^"]*")/g,
    `$1mailto:${escapeHtml(config.supportEmail)}$2`
  );

  // Sync [data-support-mailto] href ONLY — preserve custom button text!
  html = html.replace(
    /(<a\b[^>]*data-support-mailto[^>]*href=")mailto:[^"?]*([^"]*")/g,
    `$1mailto:${escapeHtml(config.supportEmail)}$2`
  );

  // Sync smart links (supports optional slug value: data-smart-link="dribble-master")
  html = html.replace(
    /(<a\b[^>]*data-smart-link(?:="([^"]*)")?[^>]*href=")[^"]*(")/g,
    (_m, prefix, slug, suffix) => {
      const targetSlug = slug && config.games[slug] ? slug : config.featuredGame;
      return `${prefix}${escapeHtml(config.siteUrl)}/get/${encodeURIComponent(targetSlug)}${suffix}`;
    }
  );
  html = html.replace(
    /(<[^>]*data-smart-link-label(?:="([^"]*)")?[^>]*>)[^<]*(<\/[^>]+>)/g,
    (_m, openTag, slug, closeTag) => {
      const targetSlug = slug && config.games[slug] ? slug : config.featuredGame;
      return `${openTag}${escapeHtml(config.domain)}/get/${escapeHtml(targetSlug)}${closeTag}`;
    }
  );
  html = html.replace(
    /(<[^>]*data-smart-copy(?:="([^"]*)")?[^>]*data-copy-text=")[^"]*(")/g,
    (_m, prefix, slug, suffix) => {
      const targetSlug = slug && config.games[slug] ? slug : config.featuredGame;
      return `${prefix}${escapeHtml(config.siteUrl)}/get/${encodeURIComponent(targetSlug)}${suffix}`;
    }
  );

  if (html !== original) {
    fs.writeFileSync(filePath, html, "utf8");
    return true;
  }
  return false;
}

export function applyConfig() {
  const config = loadAndNormalizeConfig(CONFIG_PATH);
  const gamePages = discoverGamePages();

  // 1. Write browser-accessible site-config.js
  const assetsDir = path.join(PUBLIC_DIR, "assets");
  fs.mkdirSync(assetsDir, { recursive: true });
  const jsOut =
    `// Auto-generated by scripts/apply-config.mjs from site.config.json\n` +
    `window.FLYING_FIST_CONFIG = ${JSON.stringify(config, null, 2)};\n`;
  fs.writeFileSync(path.join(assetsDir, "site-config.js"), jsOut, "utf8");

  // 2. Write robots.txt
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`;
  fs.writeFileSync(path.join(PUBLIC_DIR, "robots.txt"), robots, "utf8");

  // 3. Write sitemap.xml (auto-includes all /games/*.html)
  const sitemapRoutes = [
    "/",
    ...gamePages.map(([, canonicalPath]) => canonicalPath),
    "/press",
    "/support",
    "/privacy",
  ];
  const sitemap =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    sitemapRoutes
      .map((route) => `  <url>\n    <loc>${escapeHtml(config.siteUrl + route)}</loc>\n  </url>`)
      .join("\n") +
    `\n</urlset>\n`;
  fs.writeFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), sitemap, "utf8");

  // 4. Sync HTML pages
  const pages = [
    ["index.html", "/"],
    ...gamePages,
    ["privacy.html", "/privacy"],
    ["support.html", "/support"],
    ["press.html", "/press"],
    ["404.html", "/404"],
  ];
  let updatedCount = 0;
  for (const [filename, canonicalPath] of pages) {
    if (updateHtmlFile(path.join(PUBLIC_DIR, filename), config, canonicalPath)) {
      updatedCount += 1;
    }
  }

  console.log(
    JSON.stringify({
      message: "site_config_synced",
      domain: config.domain,
      supportEmail: config.supportEmail,
      featuredGame: config.featuredGame,
      gamesCount: Object.keys(config.games).length,
      htmlUpdated: updatedCount,
    })
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
  applyConfig();
}
