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
const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, acceptDownloads: true });
const pageErrors = [];
const unexpectedExternalRequests = [];
let worldBankRequests = 0;
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("request", (request) => {
  const url = new URL(request.url());
  if (url.hostname !== "127.0.0.1" && !["api.worldbank.org", "overpass-api.de"].includes(url.hostname)) unexpectedExternalRequests.push(request.url());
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
  assert.equal(await page.locator(".top-right .status, .version").count(), 0, "The atlas header should use quiet metadata instead of decorative badges.");
  assert.equal(await page.locator(".brand-mark svg").count(), 1, "The wordmark should use the custom vector globe mark.");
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
  const exportPath = await download.path();
  assert.ok(exportPath, "The imported GeoJSON should be available as a download.");
  const exported = JSON.parse(await readFile(exportPath, "utf8"));
  assert.equal(exported.features.length, 2);
  assert.ok(exported.features.some(feature => feature.properties?.name === "Test cable route"));
  page.on("dialog", (dialog) => dialog.accept());
  await page.locator("#clear-data").click();
  await page.locator("#import-summary").filter({ hasText: "No user dataset imported" }).waitFor();
  assert.equal(await page.locator(".imported-place").count(), 0);
  assert.equal(await page.locator("#export-data").isDisabled(), true);

  assert.deepEqual(pageErrors, [], "WorldTrace must not throw browser runtime errors.");
  assert.deepEqual(unexpectedExternalRequests, [], "WorldTrace must not load remote fonts, analytics, or unapproved third-party embeds.");
  console.log("WorldTrace browser checks passed: globe controls, city search, opt-in World Bank data, country selection, and OpenStreetMap layer.");
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
