import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

test("hosted mobile offline page publishes an installable manifest", async () => {
  const manifest = JSON.parse(
    await readFile(new URL("../public/osh-b-offline.webmanifest", import.meta.url), "utf8"),
  );

  assert.equal(manifest.name, "2026 職安乙級訓練系統｜手機離線版");
  assert.equal(manifest.short_name, "職安乙級");
  assert.equal(manifest.start_url, "/osh-b-offline.html");
  assert.equal(manifest.scope, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.lang, "zh-Hant-TW");
  assert.deepEqual(
    manifest.icons.map(({ src, sizes, type }) => ({ src, sizes, type })),
    [
      { src: "/pwa-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  );
});

test("Safari-hosted offline page registers its worker and reports readiness", async () => {
  const html = await readFile(
    new URL("../public/osh-b-offline.html", import.meta.url),
    "utf8",
  );
  const bootstrap = html.match(
    /<script id="mobile-pwa-bootstrap">([\s\S]*?)<\/script>/i,
  );
  assert.ok(bootstrap, "missing mobile PWA bootstrap");

  let loadHandler;
  const registrations = [];
  const status = { dataset: {}, textContent: "手機離線版" };
  const context = vm.createContext({
    console,
    document: {
      getElementById(id) {
        return id === "offline-status" ? status : null;
      },
    },
    location: { protocol: "https:" },
    navigator: {
      serviceWorker: {
        async register(url, options) {
          registrations.push({ url, options });
          return { scope: options.scope };
        },
        ready: Promise.resolve(),
      },
    },
    window: {
      addEventListener(type, handler) {
        if (type === "load") loadHandler = handler;
      },
    },
  });

  new vm.Script(bootstrap[1]).runInContext(context);
  assert.equal(typeof loadHandler, "function");
  await loadHandler();

  assert.deepEqual(JSON.parse(JSON.stringify(registrations)), [
    { url: "/osh-b-offline-sw.js", options: { scope: "/" } },
  ]);
  assert.equal(status.textContent, "已可離線使用");
  assert.equal(status.dataset.state, "ready");
});

test("mobile page keeps install readiness visible and explains blocked file previews", async () => {
  const html = await readFile(
    new URL("../public/osh-b-offline.html", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(
    html,
    /@media\(max-width:680px\)\{\.offline\{display:none\}/,
    "the install-readiness badge must stay visible on phones",
  );
  assert.match(
    html,
    /<noscript><div class="js-warning">[^<]*iPhone[^<]*檔案預覽[^<]*Safari[^<]*<\/div><\/noscript>/,
  );
});

test("mobile service worker pre-caches the complete interactive single-file app", async () => {
  const source = await readFile(
    new URL("../public/osh-b-offline-sw.js", import.meta.url),
    "utf8",
  );
  const handlers = {};
  const cachedBatches = [];
  let skippedWaiting = false;
  const context = vm.createContext({
    Promise,
    URL,
    caches: {
      async open() {
        return {
          async addAll(urls) {
            cachedBatches.push([...urls]);
          },
        };
      },
    },
    self: {
      addEventListener(type, handler) {
        handlers[type] = handler;
      },
      async skipWaiting() {
        skippedWaiting = true;
      },
    },
  });

  new vm.Script(source).runInContext(context);
  assert.equal(typeof handlers.install, "function");

  let installation;
  handlers.install({ waitUntil(promise) { installation = promise; } });
  await installation;

  assert.deepEqual(cachedBatches, [[
    "/osh-b-offline.html",
    "/osh-b-offline.webmanifest",
    "/apple-touch-icon.png",
    "/pwa-icon-192.png",
    "/pwa-icon-512.png",
  ]]);
  assert.equal(skippedWaiting, true);
});

test("mobile service worker does not replace the normal online site with the offline exam", async () => {
  const source = await readFile(
    new URL("../public/osh-b-offline-sw.js", import.meta.url),
    "utf8",
  );
  const handlers = {};
  const offlinePage = { source: "offline-cache" };
  const networkPage = { source: "network" };
  const context = vm.createContext({
    Promise,
    URL,
    async fetch() {
      return networkPage;
    },
    caches: {
      async match(key) {
        return key === "/osh-b-offline.html" ? offlinePage : undefined;
      },
    },
    self: {
      location: { origin: "https://exam.example" },
      addEventListener(type, handler) {
        handlers[type] = handler;
      },
    },
  });

  new vm.Script(source).runInContext(context);
  let response;
  handlers.fetch({
    request: {
      method: "GET",
      mode: "navigate",
      url: "https://exam.example/",
    },
    respondWith(promise) {
      response = promise;
    },
  });

  assert.equal(await response, networkPage);
});

test("mobile install icons are valid PNG files at their declared sizes", async () => {
  for (const [name, expectedSize] of [
    ["pwa-icon-192.png", 192],
    ["pwa-icon-512.png", 512],
    ["apple-touch-icon.png", 180],
  ]) {
    const image = await readFile(new URL(`../public/${name}`, import.meta.url));
    assert.deepEqual([...image.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(image.readUInt32BE(16), expectedSize, `${name} width`);
    assert.equal(image.readUInt32BE(20), expectedSize, `${name} height`);
  }
});
