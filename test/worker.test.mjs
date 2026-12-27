import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  applyConfig,
  loadAndNormalizeConfig,
  renderStoreBadgesHtml,
} from "../scripts/apply-config.mjs";
import { resolveSmartRedirect } from "../src/worker.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const BASE_GET_URL = "https://flyingfistgames.com/get";

const makeConfig = (gameOverrides = {}, extraGames = {}) => ({
  studioName: "Flying Fist Games",
  domain: "flyingfistgames.com",
  siteUrl: "https://flyingfistgames.com",
  supportEmail: "support@flyingfistgames.com",
  copyrightYear: 2026,
  featuredGame: "dribble-master",
  games: {
    "dribble-master": {
      slug: "dribble-master",
      title: "Dribble Master",
      version: "1.0.0",
      tagline: "Rule the Blacktop. Ignite the Streak.",
      pagePath: "/games/dribble-master",
      smartLinkPath: "/get/dribble-master",
      androidPackageId: "com.dribblemaster.game",
      iosBundleId: "com.dribblemaster.game",
      stores: {
        googlePlay: {
          status: "coming_soon",
          url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
          label: "Google Play",
          sublabel: "GET IT ON",
        },
        appStore: {
          status: "coming_soon",
          appleAppId: "",
          url: "https://apps.apple.com/app/dribble-master/id0000000000",
          label: "App Store",
          sublabel: "Download on the",
        },
        ...gameOverrides,
      },
    },
    ...extraGames,
  },
});

test("resolveSmartRedirect falls back to /games/dribble-master#download when stores are coming_soon", () => {
  const cfg = makeConfig();
  const cases = [
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile"],
    ["iPad", "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Safari/604.1"],
    ["Android", "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36"],
    ["Desktop", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"],
  ];

  for (const [label, ua] of cases) {
    const decision = resolveSmartRedirect(BASE_GET_URL, ua, cfg);
    assert.equal(
      decision.location,
      "https://flyingfistgames.com/games/dribble-master#download",
      `${label} should fall back to /games/dribble-master#download`
    );
    assert.equal(decision.gameSlug, "dribble-master");
    assert.equal(decision.targetStore, null);
  }
});

test("resolveSmartRedirect routes /get/<slug> independently for multiple games and handles unknown slugs", () => {
  const cfg = makeConfig(
    {
      googlePlay: {
        status: "live",
        url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
      },
    },
    {
      "second-game": {
        slug: "second-game",
        title: "Second Game",
        version: "0.1.0",
        tagline: "Coming Soon",
        pagePath: "/games/second-game",
        stores: {
          googlePlay: {
            status: "coming_soon",
            url: "https://play.google.com/store/apps/details?id=com.flyingfist.second",
          },
          appStore: {
            status: "live",
            url: "https://apps.apple.com/app/second-game/id111222333",
          },
        },
      },
    }
  );

  const dmAndroid = resolveSmartRedirect(
    `${BASE_GET_URL}/dribble-master`,
    "Mozilla/5.0 (Linux; Android 15; Pixel 9)",
    cfg
  );
  assert.equal(dmAndroid.targetStore, "googlePlay");
  assert.equal(
    dmAndroid.location,
    "https://play.google.com/store/apps/details?id=com.dribblemaster.game"
  );

  const secondIos = resolveSmartRedirect(
    `${BASE_GET_URL}/second-game`,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    cfg
  );
  assert.equal(secondIos.targetStore, "appStore");
  assert.equal(
    secondIos.location,
    "https://apps.apple.com/app/second-game/id111222333"
  );

  const secondAndroid = resolveSmartRedirect(
    `${BASE_GET_URL}/second-game`,
    "Mozilla/5.0 (Linux; Android 15; Pixel 9)",
    cfg
  );
  assert.equal(secondAndroid.targetStore, null);
  assert.equal(
    secondAndroid.location,
    "https://flyingfistgames.com/games/second-game#download"
  );

  const unknown = resolveSmartRedirect(
    `${BASE_GET_URL}/unknown-game`,
    "Mozilla/5.0 (Linux; Android 15; Pixel 9)",
    cfg
  );
  assert.equal(unknown.gameSlug, null);
  assert.equal(unknown.targetStore, null);
  assert.equal(unknown.location, "https://flyingfistgames.com/#games");
});

test("resolveSmartRedirect blocks placeholder Apple ID and supports ?platform= and ?game= overrides", () => {
  const placeholderCfg = makeConfig({
    appStore: {
      status: "live",
      url: "https://apps.apple.com/app/dribble-master/id0000000000",
    },
  });
  const guarded = resolveSmartRedirect(
    `${BASE_GET_URL}/dribble-master`,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    placeholderCfg
  );
  assert.equal(guarded.targetStore, null);
  assert.equal(
    guarded.location,
    "https://flyingfistgames.com/games/dribble-master#download"
  );

  const liveCfg = makeConfig({
    googlePlay: {
      status: "live",
      url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
    },
    appStore: {
      status: "live",
      url: "https://apps.apple.com/app/dribble-master/id987654321",
    },
  });

  const desktopUa = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
  assert.equal(
    resolveSmartRedirect(`${BASE_GET_URL}?game=dribble-master&platform=android`, desktopUa, liveCfg)
      .location,
    "https://play.google.com/store/apps/details?id=com.dribblemaster.game"
  );
  assert.equal(
    resolveSmartRedirect(`${BASE_GET_URL}/dribble-master?platform=ios`, desktopUa, liveCfg).location,
    "https://apps.apple.com/app/dribble-master/id987654321"
  );
  assert.equal(
    resolveSmartRedirect(`${BASE_GET_URL}/dribble-master?platform=desktop`, "iPhone", liveCfg)
      .location,
    "https://flyingfistgames.com/games/dribble-master#download"
  );
});

test("renderStoreBadgesHtml avoids broken href='#' for coming_soon and renders anchors for live", () => {
  const comingSoonHtml = renderStoreBadgesHtml(makeConfig().games["dribble-master"]);
  assert.ok(comingSoonHtml.includes('aria-disabled="true"'));
  assert.ok(!comingSoonHtml.includes('href="#"'));

  const liveHtml = renderStoreBadgesHtml(
    makeConfig({
      googlePlay: {
        status: "live",
        url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
        label: "Google Play",
        sublabel: "GET IT ON",
      },
    }).games["dribble-master"]
  );
  assert.ok(
    liveHtml.includes('href="https://play.google.com/store/apps/details?id=com.dribblemaster.game"')
  );
});

test("site.config.json is valid and normalized for multi-game catalog", () => {
  const config = loadAndNormalizeConfig();
  assert.equal(config.domain, "flyingfistgames.com");
  assert.equal(config.supportEmail, "support@flyingfistgames.com");
  assert.equal(config.featuredGame, "dribble-master");
  assert.ok(config.games["dribble-master"]);
});

test("applyConfig preserves custom Support page action button labels", () => {
  applyConfig();
  const supportHtml = fs.readFileSync(path.join(PUBLIC_DIR, "support.html"), "utf8");
  assert.ok(supportHtml.includes(">Report a Bug / General Help</a>"));
  assert.ok(supportHtml.includes(">Purchase &amp; Restore Help</a>"));
  assert.ok(supportHtml.includes(">Request Data Deletion</a>"));
  assert.ok(
    supportHtml.includes('href="mailto:support@flyingfistgames.com?subject=Flying%20Fist%20Games%3A%20Bug%20Report%20%2F%20Support"')
  );
  assert.ok(
    supportHtml.includes('href="mailto:support@flyingfistgames.com?subject=Flying%20Fist%20Games%3A%20Purchase%20%26%20Restore%20Help"')
  );
  assert.ok(
    supportHtml.includes('href="mailto:support@flyingfistgames.com?subject=Flying%20Fist%20Games%3A%20Data%20Deletion%20Request"')
  );
});

test("all required static pages, sitemap entries, and official images exist and are compliant", () => {
  const requiredFiles = [
    "index.html",
    "games/dribble-master.html",
    "privacy.html",
    "support.html",
    "press.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    "_headers",
    "assets/styles.css",
    "assets/site.js",
    "assets/site-config.js",
    "assets/images/flying-fist-logo-transparent.png",
    "assets/images/flying-fist-logo.png",
    "assets/images/flying-fist-monogram-transparent.png",
    "assets/images/flying-fist-monogram.png",
    "assets/images/flying-fist-wordmark.png",
    "assets/images/dribble-master-title-logo.png",
    "assets/images/dribble-master-icon-1024.png",
    "assets/images/dribble-master-icon-192.png",
    "assets/images/dribble-master-key-art.png",
  ];

  for (const rel of requiredFiles) {
    assert.ok(fs.existsSync(path.join(PUBLIC_DIR, rel)), `Missing required file: public/${rel}`);
  }

  for (const removed of [
    "assets/images/flying-fist-emblem.svg",
    "assets/images/dribble-master-icon.svg",
    "assets/images/flying-fist-key-art.png",
  ]) {
    assert.ok(!fs.existsSync(path.join(PUBLIC_DIR, removed)), `Removed asset should not exist: public/${removed}`);
  }

  const htmlPages = [
    "index.html",
    "games/dribble-master.html",
    "privacy.html",
    "support.html",
    "press.html",
    "404.html",
  ];
  for (const page of htmlPages) {
    const content = fs.readFileSync(path.join(PUBLIC_DIR, page), "utf8");
    assert.ok(content.includes("flyingfistgames.com"), `${page} should include domain`);
    assert.ok(content.includes("support@flyingfistgames.com"), `${page} should include support email`);
    assert.ok(!content.includes('href="#"'), `${page} must not contain broken href="#" links`);
    assert.ok(!content.includes("flying-fist-emblem.svg"), `${page} must not reference removed flying-fist-emblem.svg`);
    assert.ok(!content.includes("dribble-master-icon.svg"), `${page} must not reference removed dribble-master-icon.svg`);
    assert.ok(!content.includes("flying-fist-key-art.png"), `${page} must not reference old flying-fist-key-art.png`);
    assert.ok(!content.includes("—"), `${page} must not contain literal em-dashes`);
    assert.ok(!content.includes("&mdash;"), `${page} must not contain &mdash; entities`);
    assert.ok(!content.toUpperCase().includes("%E2%80%94"), `${page} must not contain URL-encoded em-dashes`);
    assert.ok(!content.includes("Smart Download Link"), `${page} must not call out Smart Download Link`);
    assert.ok(!content.includes("Direct game download link"), `${page} must not expose raw download link label`);
    assert.ok(!content.includes("Universal download link"), `${page} must not expose universal download link label`);

    for (const countPhrase of [
      "9 Courts",
      "9 Courses",
      "9 themed",
      "4 Free Starter",
      "5 Season 1",
      "7-Ball",
      "7 Distinct",
      "7 balls",
      "7 physics-driven",
      "20 Achievements",
      "20 achievements",
      "12 synthesized",
      "12 SFX",
      "7 looping",
      "6 Languages",
    ]) {
      assert.ok(!content.includes(countPhrase), `${page} must not hardcode asset count: "${countPhrase}"`);
    }
  }

  // Mobile-only Dribble Master checks
  const dmHtml = fs.readFileSync(path.join(PUBLIC_DIR, "games/dribble-master.html"), "utf8");
  const supportCheckHtml = fs.readFileSync(path.join(PUBLIC_DIR, "support.html"), "utf8");
  const pressHtml = fs.readFileSync(path.join(PUBLIC_DIR, "press.html"), "utf8");
  const dmPressSection = pressHtml.slice(pressHtml.indexOf('id="dribble-master"'));
  for (const [label, html] of [
    ["games/dribble-master.html", dmHtml],
    ["support.html", supportCheckHtml],
    ["press.html#dribble-master", dmPressSection],
  ]) {
    for (const kbmPhrase of ["Keyboard", "keyboard", "A/D", "Space/W", "Esc/P", "Windows &amp; Web"]) {
      assert.ok(!html.includes(kbmPhrase), `${label} must not reference desktop/KBM phrase: "${kbmPhrase}"`);
    }
  }

  const supportHtml = fs.readFileSync(path.join(PUBLIC_DIR, "support.html"), "utf8");
  assert.ok(supportHtml.includes('id="data-deletion"'), "support.html must include #data-deletion section");

  const sitemapXml = fs.readFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), "utf8");
  assert.ok(
    sitemapXml.includes("https://flyingfistgames.com/games/dribble-master"),
    "sitemap.xml must include /games/dribble-master"
  );
});
