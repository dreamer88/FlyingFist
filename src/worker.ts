import siteConfig from "../site.config.json" with { type: "json" };

export type Platform = "ios" | "android" | "desktop";

export interface StoreEntry {
  status: string;
  url: string;
  appleAppId?: string;
  label?: string;
  sublabel?: string;
}

export interface GameConfig {
  slug: string;
  title: string;
  version: string;
  releaseStatus?: string;
  genre?: string;
  tagline: string;
  pagePath?: string;
  smartLinkPath?: string;
  androidPackageId?: string;
  iosBundleId?: string;
  stores: {
    googlePlay?: StoreEntry;
    appStore?: StoreEntry;
    itchIo?: StoreEntry;
    webDemo?: StoreEntry;
  };
}

export interface SiteConfig {
  studioName: string;
  studioTagline?: string;
  domain: string;
  siteUrl: string;
  supportEmail: string;
  copyrightYear: number;
  featuredGame: string;
  games: Record<string, GameConfig>;
}

export interface RedirectDecision {
  location: string;
  platform: Platform;
  gameSlug: string | null;
  targetStore: "appStore" | "googlePlay" | null;
}

const PLACEHOLDER_APPLE_ID = "id0000000000";

function isValidLiveStoreUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl || !rawUrl.trim()) return false;
  const trimmed = rawUrl.trim();
  if (trimmed.includes(PLACEHOLDER_APPLE_ID)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function detectPlatform(requestUrl: string, userAgent: string): Platform {
  const parsed = new URL(requestUrl);
  const override = parsed.searchParams.get("platform")?.trim().toLowerCase();
  if (override === "ios" || override === "android" || override === "desktop") {
    return override;
  }
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  if (/android/i.test(userAgent)) return "android";
  return "desktop";
}

function extractGameSlug(requestUrl: string, config: SiteConfig): string {
  const parsed = new URL(requestUrl);
  const pathMatch = parsed.pathname.match(/^\/get\/([^/]+)\/?$/i);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]).trim().toLowerCase();
  }
  const queryGame = parsed.searchParams.get("game")?.trim().toLowerCase();
  if (queryGame) {
    return queryGame;
  }
  return config.featuredGame;
}

export function resolveSmartRedirect(
  requestUrl: string,
  userAgent: string,
  config: SiteConfig = siteConfig
): RedirectDecision {
  const platform = detectPlatform(requestUrl, userAgent);
  const requestedSlug = extractGameSlug(requestUrl, config);
  const game = config.games[requestedSlug];

  if (!game) {
    return {
      location: new URL("/#games", requestUrl).toString(),
      platform,
      gameSlug: null,
      targetStore: null,
    };
  }

  const pagePath = game.pagePath || `/games/${requestedSlug}`;
  const fallbackLocation = new URL(`${pagePath}#download`, requestUrl).toString();

  if (platform === "ios") {
    const appStore = game.stores.appStore;
    if (appStore?.status === "live" && isValidLiveStoreUrl(appStore.url)) {
      return {
        location: appStore.url,
        platform,
        gameSlug: requestedSlug,
        targetStore: "appStore",
      };
    }
  }

  if (platform === "android") {
    const googlePlay = game.stores.googlePlay;
    if (googlePlay?.status === "live" && isValidLiveStoreUrl(googlePlay.url)) {
      return {
        location: googlePlay.url,
        platform,
        gameSlug: requestedSlug,
        targetStore: "googlePlay",
      };
    }
  }

  return {
    location: fallbackLocation,
    platform,
    gameSlug: requestedSlug,
    targetStore: null,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (
      (request.method === "GET" || request.method === "HEAD") &&
      (pathname === "/get" || pathname.startsWith("/get/"))
    ) {
      const userAgent = request.headers.get("User-Agent") ?? "";
      const decision = resolveSmartRedirect(request.url, userAgent, siteConfig);

      console.log(
        JSON.stringify({
          message: "smart_redirect",
          platform: decision.platform,
          gameSlug: decision.gameSlug,
          targetStore: decision.targetStore,
          location: decision.location,
        })
      );

      return new Response(null, {
        status: 302,
        headers: {
          Location: decision.location,
          "Cache-Control": "private, no-store",
          Vary: "User-Agent",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (request.method === "GET" && pathname === "/health") {
      const gamesSummary = Object.fromEntries(
        Object.entries(siteConfig.games).map(([slug, game]) => [
          slug,
          {
            title: game.title,
            googlePlay: game.stores.googlePlay?.status ?? "hidden",
            appStore: game.stores.appStore?.status ?? "hidden",
          },
        ])
      );

      return new Response(
        JSON.stringify({
          ok: true,
          studio: siteConfig.studioName,
          domain: siteConfig.domain,
          featuredGame: siteConfig.featuredGame,
          games: gamesSummary,
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        }
      );
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
