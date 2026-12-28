import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, "http://127.0.0.1").pathname;
    const relative = decodeURIComponent(pathname === "/" ? "/index.html" : pathname);
    const file = resolve(root, "." + relative);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pageErrors = [];
let worldBankRequests = 0;
page.on("pageerror", (error) => pageErrors.push(error.message));

await page.route("https://unpkg.com/maplibre-gl@6.23.0/dist/maplibre-gl.css", async (route) => {
  await route.fulfill({ status: 200, contentType: "text/css", headers: { "access-control-allow-origin": "*" }, body: ".maplibregl-canvas{display:block}" });
});
await page.route("https://unpkg.com/maplibre-gl@6.23.0/dist/maplibre-gl.mjs", async (route) => {
  const mock = `
    globalThis.__worldTraceMapCalls = [];
    class FakeMap {
      constructor(options) {
        this.options = options;
        this.handlers = {};
        this.sources = { openmaptiles: {} };
        this.layers = [
          { id: "transportation", type: "line", "source-layer": "transportation", source: "openmaptiles" },
          { id: "rail", type: "line", "source-layer": "transportation", source: "openmaptiles" },
          { id: "building", type: "fill", "source-layer": "building", source: "openmaptiles" },
          { id: "water", type: "fill", "source-layer": "water", source: "openmaptiles" },
          { id: "park", type: "fill", "source-layer": "park", source: "openmaptiles" },
          { id: "labels", type: "symbol", source: "openmaptiles" }
        ];
        this.center = { lng: 0, lat: 20 };
        this.zoom = 1.35;
        this.pitch = 0;
        this.bearing = 0;
        setTimeout(() => { this.emit("style.load"); }, 0);
      }
      on(name, fn) { (this.handlers[name] ||= []).push(fn); return this; }
      once(name, fn) { const wrapped = (...args) => { this.off(name, wrapped); fn(...args); }; return this.on(name, wrapped); }
      off(name, fn) { this.handlers[name] = (this.handlers[name] || []).filter((item) => item !== fn); return this; }
      emit(name, event = {}) { (this.handlers[name] || []).slice().forEach((fn) => fn(event)); }
      addControl() {}
      getStyle() { return { layers: this.layers }; }
      getSource(id) { return this.sources[id] || null; }
      addSource(id, source) { this.sources[id] = source; globalThis.__worldTraceMapCalls.push({ type: "addSource", id, source }); }
      removeSource(id) { delete this.sources[id]; }
      getLayer(id) { return this.layers.find((layer) => layer.id === id); }
      removeLayer(id) { this.layers = this.layers.filter((layer) => layer.id !== id); }
      addLayer(layer) { this.layers.push(layer); globalThis.__worldTraceMapCalls.push({ type: "addLayer", layer }); }
      setLayoutProperty(id, property, value) { globalThis.__worldTraceMapCalls.push({ type: "setLayoutProperty", id, property, value }); }
      setStyle(style) { this.options.style = style; setTimeout(() => this.emit("style.load"), 0); }
      setFog(options) { globalThis.__worldTraceMapCalls.push({ type: "setFog", options }); }
      queryRenderedFeatures() { return []; }
      getCenter() { return this.center; }
      getZoom() { return this.zoom; }
      getPitch() { return this.pitch; }
      getBearing() { return this.bearing; }
      isStyleLoaded() { return true; }
      resize() {}
      jumpTo(options) { Object.assign(this, options); }
      flyTo(options) { globalThis.__worldTraceMapCalls.push({ type: "flyTo", options }); }
      remove() {}
    }
    export class Map extends FakeMap {}
    export class NavigationControl {}
    export class ScaleControl {}
    export class Popup { setLngLat() { return this; } setDOMContent() { return this; } addTo() { return this; } }
  `;
  await route.fulfill({ status: 200, contentType: "application/javascript", headers: { "access-control-allow-origin": "*" }, body: mock });
});
await page.route("https://nominatim.openstreetmap.org/search**", async (route) => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{ name: "Cincinnati", display_name: "Cincinnati, Hamilton County, Ohio, United States", lon: "-84.5120", lat: "39.1031" }])
  });
});

await page.route("https://api.worldbank.org/**", async (route) => {
  worldBankRequests++;
  const url = new URL(route.request().url());
  if (url.pathname.endsWith("/country")) {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([{}, [{
        iso2Code: "US",
        id: "USA",
        name: "United States",
        capitalCity: "Washington, D.C.",
        region: { id: "NAC", value: "North America" },
        incomeLevel: { value: "High income" },
        latitude: "38.9",
        longitude: "-77.0"
      }]])
    });
    return;
  }
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{}, [{ countryiso3code: "USA", value: 123, date: "2024" }]])
  });
});
await page.route("https://www.pch.net/api/ixp/directory/Active", async (route) => {
  await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([
    { id: "1", name: "Test Internet Exchange", cit: "Cincinnati", ctry: "United States", lat: "39.1031", lon: "-84.5120", stat: "Active", prts: "12", updt: "2026-12-27", url: "https://example.org" },
    { id: "2", name: "Invalid coordinate", cit: "Nowhere", ctry: "Test", lat: "91", lon: "0", stat: "Active", prts: "0", updt: "0000-00-00" },
    { id: "3", name: "Inactive exchange", cit: "Nowhere", ctry: "Test", lat: "10", lon: "10", stat: "Defunct", prts: "0", updt: "0000-00-00" },
    { id: "4", name: "Missing coordinates", cit: "Nowhere", ctry: "Test", lat: null, lon: null, stat: "Active", prts: null, updt: "0000-00-00" }
  ]) });
});

await page.route("https://overpass-api.de/api/interpreter", async (route) => {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({
      elements: [{
        type: "way",
        id: 42,
        tags: { name: "Test submarine cable" },
        geometry: [{ lat: 51.5, lon: -0.1 }, { lat: 52, lon: 0.2 }]
      }]
    })
  });
});

try {
  await page.goto("http://127.0.0.1:" + address.port, { waitUntil: "networkidle" });
  assert.equal(await page.locator(".brand-name").textContent(), "WORLD TRACE");
  assert.equal(await page.locator(".brand-sub").textContent(), "GLOBAL CONNECTIVITY ATLAS");
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "true", "The detailed atlas should open first.");
  await page.locator("#map-status").filter({ hasText: "Vector map ready" }).waitFor();
  await page.locator("#map-mode").click();
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "false", "The original globe should remain available as a fallback.");
  const globeSize = await page.locator("#globe").evaluate((canvas) => {
    const rect = canvas.getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  });
  assert.ok(Math.abs(globeSize.width - globeSize.height) <= 1, "The globe canvas must remain circular.");
  await page.setViewportSize({ width: 375, height: 812 });
  const mobileWidth = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }));
  assert.ok(mobileWidth.content <= mobileWidth.viewport, "The mobile layout must not scroll horizontally.");
  await page.setViewportSize({ width: 1280, height: 800 });

  assert.equal(worldBankRequests, 0, "World Bank data must not load before user action.");

  await page.locator("#zoom-in").click();
  await page.locator("#zoom-out").click();
  await page.locator("#reset-view").click();
  await page.locator("#search").fill("London");
  await page.locator("#place-list .place").filter({ hasText: "London" }).click();
  assert.equal(await page.locator("#detail-title").textContent(), "London");

  await page.locator("#load-metrics").click();
  await page.locator("#metric-status").filter({ hasText: "10 of 10 indicators loaded" }).waitFor();
  assert.ok(worldBankRequests >= 11, "Expected country directory plus indicator requests.");
  await page.locator("#search").fill("United States");
  await page.locator("#place-list .country-place").filter({ hasText: "United States" }).click();
  assert.equal(await page.locator("#detail-title").textContent(), "United States");
  assert.equal(await page.locator("#detail-confidence").textContent(), "Total population");
  await page.locator("#metric-select").selectOption("gdp");
  assert.equal(await page.locator("#detail-confidence").textContent(), "GDP per capita", "The selected country's detail panel must follow the active indicator.");
  await page.locator("#search").fill("London");
  await page.locator("#place-list .place").filter({ hasText: "London" }).click();
  assert.equal(await page.locator("#detail-title").textContent(), "London");

  await page.locator("#load-osm-cables").click();
  await page.locator("#osm-status").filter({ hasText: "1 mapped line features loaded" }).waitFor();
  assert.equal(await page.locator("#count-osm-cables").textContent(), "1");

  await page.locator("#reset-view").click();
  await page.locator(".import-panel summary").click();
  await page.locator("#import-source").fill("WorldTrace browser fixture");
  await page.locator("#import-license").fill("Test fixture only");
  await page.locator("#import-category").selectOption("cables");
  await page.locator("#import-file").setInputFiles({
    name: "test-cable.geojson",
    mimeType: "application/geo+json",
    buffer: Buffer.from(JSON.stringify({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { name: "Test cable route", category: "cables" },
          geometry: { type: "LineString", coordinates: [[-13, 4.5], [-10, 4.5]] }
        },
        {
          type: "Feature",
          properties: { name: "Test anchor", category: "cables" },
          geometry: { type: "Point", coordinates: [-13, 4.5] }
        }
      ]
    }))
  });
  await page.locator("#import-status").filter({ hasText: "Imported 2 features locally" }).waitFor();
  assert.equal(await page.locator("#cables").isChecked(), true, "Imported categories should be enabled automatically.");
  await page.locator("#search").fill("");
  await page.locator(".imported-place").nth(1).click();
  assert.equal(await page.locator("#detail-title").textContent(), "Test anchor");
  const globeBox = await page.locator("#globe").boundingBox();
  await page.locator("#globe").click({ position: { x: globeBox.width / 2 + 6, y: globeBox.height / 2 } });
  assert.equal(await page.locator("#detail-title").textContent(), "Test cable route", "A visible imported route should be selectable directly on the globe.");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#export-data").click()
  ]);
  assert.equal(download.suggestedFilename(), "worldtrace-import.geojson");
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator("#clear-data").click();
  await page.locator("#import-summary").filter({ hasText: "No user dataset imported" }).waitFor();


  await page.locator("#map-mode").click();
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "true", "The detailed vector globe must be available after the fallback globe.");
  await page.locator("#map-status").filter({ hasText: "Vector map ready" }).waitFor();
  await page.locator("#map-load-ixps").click();
  await page.locator("#map-status").filter({ hasText: "1 active IXP locations loaded" }).waitFor();
  assert.equal(await page.locator("#map-layer-ixps").getAttribute("data-count"), "1", "Only active records with valid coordinates should be mapped.");
  await page.locator("#map-layer-ixps").uncheck();
  await page.waitForFunction(() => globalThis.__worldTraceMapCalls?.some((call) => call.type === "setLayoutProperty" && call.id === "worldtrace-pch-ixps" && call.value === "none"));
  await page.locator("#map-layer-availability").filter({ hasText: "Layer coverage in this style" }).waitFor();
  assert.equal(await page.locator("#detail-map").getAttribute("data-buildings3d"), "available", "The test style exposes the expected 3D building source layer.");
  await page.waitForFunction(() => globalThis.__worldTraceMapCalls?.some((call) => call.type === "addLayer" && call.layer.id === "worldtrace-osm-cables"));
  await page.locator("#map-layer-cables").uncheck();
  await page.waitForFunction(() => globalThis.__worldTraceMapCalls?.some((call) => call.type === "setLayoutProperty" && call.id === "worldtrace-osm-cables" && call.value === "none"));
  await page.locator("#map-layer-cables").check();
  await page.locator("#map-style").selectOption("liberty");
  await page.locator("#map-cincinnati").click();
  await page.waitForFunction(() => globalThis.__worldTraceMapCalls?.some((call) => call.type === "flyTo" && Math.abs(call.options.center[0] + 84.512) < 0.001));
  await page.locator("#map-search").fill("Cincinnati Ohio");
  await page.locator("#map-search-button").click();
  await page.locator(".map-result").filter({ hasText: "Cincinnati" }).waitFor();
  await page.locator(".map-result").first().click();
  await page.waitForFunction(() => globalThis.__worldTraceMapCalls?.filter((call) => call.type === "flyTo").length >= 2);
  assert.equal(await page.locator("#map-coordinates").textContent(), "Global view", "Map controls should initialize the detailed map without breaking the original globe view.");
  await page.locator("#map-mode").click();
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "false", "The classic globe remains available as a fallback.");
  await page.locator("#map-mode").click();
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "true", "The detailed atlas can be reopened.");
  await page.locator("#map-exit").click();
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "false");

  assert.deepEqual(pageErrors, [], "WorldTrace must not throw browser runtime errors.");
  console.log("WorldTrace browser checks passed: globe controls, city search, opt-in World Bank data, country selection, and OpenStreetMap layer.");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
