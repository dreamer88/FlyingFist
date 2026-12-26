import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadAndNormalizeConfig, renderStoreBadgesHtml } from "../scripts/apply-config.mjs";
import { resolveSmartRedirect } from "../src/worker.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const BASE_URL = "https://flyingfistgames.com/get";

const makeConfig = (overrides = {}) => ({
  studioName: "Flying Fist Games",
  domain: "flyingfistgames.com",
  siteUrl: "https://flyingfistgames.com",
  supportEmail: "support@flyingfistgames.com",
  copyrightYear: 2026,
  game: {
    title: "Dribble Master",
    version: "1.0.0",
    tagline: "Fast-Paced 3D Street Basketball Infinite Runner",
    androidPackageId: "com.dribblemaster.game",
    iosBundleId: "com.dribblemaster.game",
  },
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
    ...overrides,
  },
});

test("resolveSmartRedirect falls back to /#download when stores are coming_soon", () => {
  const cfg = makeConfig();
  const cases = [
    ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile"],
    ["iPad", "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) Safari/604.1"],
    ["Android", "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36"],
    ["Desktop", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0"],
  ];

  for (const [label, ua] of cases) {
    const decision = resolveSmartRedirect(BASE_URL, ua, cfg);
    assert.equal(
      decision.location,
      "https://flyingfistgames.com/#download",
      `${label} should fall back to /#download`
    );
    assert.equal(decision.targetStore, null);
  }
});

test("resolveSmartRedirect routes Android to Google Play when only Google Play is live", () => {
  const cfg = makeConfig({
    googlePlay: {
      status: "live",
      url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
    },
    appStore: {
      status: "coming_soon",
      url: "https://apps.apple.com/app/dribble-master/id1234567890",
    },
  });

  const android = resolveSmartRedirect(
    BASE_URL,
    "Mozilla/5.0 (Linux; Android 15; Pixel 9)",
    cfg
  );
  assert.equal(android.platform, "android");
  assert.equal(android.targetStore, "googlePlay");
  assert.equal(android.location, "https://play.google.com/store/apps/details?id=com.dribblemaster.game");

  const ios = resolveSmartRedirect(
    BASE_URL,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    cfg
  );
  assert.equal(ios.platform, "ios");
  assert.equal(ios.targetStore, null);
  assert.equal(ios.location, "https://flyingfistgames.com/#download");
});

test("resolveSmartRedirect routes iOS to App Store when live with valid ID and blocks placeholder ID", () => {
  const validCfg = makeConfig({
    appStore: {
      status: "live",
      url: "https://apps.apple.com/app/dribble-master/id987654321",
    },
  });
  const liveIos = resolveSmartRedirect(
    BASE_URL,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    validCfg
  );
  assert.equal(liveIos.targetStore, "appStore");
  assert.equal(liveIos.location, "https://apps.apple.com/app/dribble-master/id987654321");

  const placeholderCfg = makeConfig({
    appStore: {
      status: "live",
      url: "https://apps.apple.com/app/dribble-master/id0000000000",
    },
  });
  const guarded = resolveSmartRedirect(
    BASE_URL,
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
    placeholderCfg
  );
  assert.equal(guarded.targetStore, null);
  assert.equal(guarded.location, "https://flyingfistgames.com/#download");
});

test("resolveSmartRedirect supports ?platform=android|ios|desktop overrides", () => {
  const cfg = makeConfig({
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
    resolveSmartRedirect(`${BASE_URL}?platform=android`, desktopUa, cfg).location,
    "https://play.google.com/store/apps/details?id=com.dribblemaster.game"
  );
  assert.equal(
    resolveSmartRedirect(`${BASE_URL}?platform=ios`, desktopUa, cfg).location,
    "https://apps.apple.com/app/dribble-master/id987654321"
  );
  assert.equal(
    resolveSmartRedirect(`${BASE_URL}?platform=desktop`, "iPhone", cfg).location,
    "https://flyingfistgames.com/#download"
  );
});

test("renderStoreBadgesHtml avoids broken href='#' for coming_soon and renders anchors for live", () => {
  const comingSoonHtml = renderStoreBadgesHtml(makeConfig());
  assert.ok(comingSoonHtml.includes("aria-disabled=\"true\""));
  assert.ok(!comingSoonHtml.includes('href="#"'));

  const liveHtml = renderStoreBadgesHtml(
    makeConfig({
      googlePlay: {
        status: "live",
        url: "https://play.google.com/store/apps/details?id=com.dribblemaster.game",
        label: "Google Play",
        sublabel: "GET IT ON",
      },
    })
  );
  assert.ok(liveHtml.includes('href="https://play.google.com/store/apps/details?id=com.dribblemaster.game"'));
});

test("site.config.json is valid and normalized", () => {
  const config = loadAndNormalizeConfig();
  assert.equal(config.domain, "flyingfistgames.com");
  assert.equal(config.supportEmail, "support@flyingfistgames.com");
});

test("all required static pages, metadata files, and copied images exist and are store-compliant", () => {
  const requiredFiles = [
    "index.html",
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

  for (const removed of ["assets/images/flying-fist-emblem.svg", "assets/images/dribble-master-icon.svg", "assets/images/flying-fist-key-art.png"]) {
    assert.ok(!fs.existsSync(path.join(PUBLIC_DIR, removed)), `Removed placeholder should not exist: public/${removed}`);
  }

  const htmlPages = ["index.html", "privacy.html", "support.html", "press.html", "404.html"];
  for (const page of htmlPages) {
    const content = fs.readFileSync(path.join(PUBLIC_DIR, page), "utf8");
    assert.ok(content.includes("flyingfistgames.com"), `${page} should include domain`);
    assert.ok(content.includes("support@flyingfistgames.com"), `${page} should include support email`);
    assert.ok(!content.includes('href="#"'), `${page} must not contain broken href="#" links`);
    assert.ok(!content.includes("flying-fist-emblem.svg"), `${page} must not reference removed flying-fist-emblem.svg`);
    assert.ok(!content.includes("dribble-master-icon.svg"), `${page} must not reference removed dribble-master-icon.svg`);
    assert.ok(!content.includes("flying-fist-key-art.png"), `${page} must not reference old flying-fist-key-art.png`);
  }

  const supportHtml = fs.readFileSync(path.join(PUBLIC_DIR, "support.html"), "utf8");
  assert.ok(supportHtml.includes('id="data-deletion"'), "support.html must include #data-deletion section");
});
