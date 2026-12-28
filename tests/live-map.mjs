import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};
const csp = "default-src 'self'; script-src 'self' https://unpkg.com; style-src 'self' https://unpkg.com; style-src-attr 'unsafe-inline'; img-src 'self' data: blob: https://*.openfreemap.org https://*.openfreemap.com; font-src 'self' https://*.openfreemap.org https://*.openfreemap.com; connect-src 'self' https://api.worldbank.org https://overpass-api.de https://www.pch.net https://*.openfreemap.org https://*.openfreemap.com https://nominatim.openstreetmap.org; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";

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
    res.writeHead(200, {
      "content-type": contentTypes[extname(file)] || "application/octet-stream",
      "content-security-policy": csp
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
const address = server.address();
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader"]
});
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const pageErrors = [];
const providerResponses = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("response", (response) => {
  if (response.url().includes("openfreemap.org")) {
    providerResponses.push({ url: response.url(), status: response.status() });
  }
});

try {
  const firstProviderResponse = page.waitForResponse((response) => response.url().includes("openfreemap.org") && response.status() >= 200 && response.status() < 300, { timeout: 60000 });
  await page.goto("http://127.0.0.1:" + address.port, { waitUntil: "domcontentloaded" });
  assert.equal(await page.locator("#map-mode").getAttribute("aria-pressed"), "true", "The detailed vector globe must open as the primary atlas.");
  await page.locator("#map-status").filter({ hasText: "Vector map ready" }).waitFor({ timeout: 60000 });
  await page.locator(".maplibregl-canvas").waitFor({ timeout: 30000 });
  await page.locator("#map-layer-availability").filter({ hasText: "Layer coverage in this style" }).waitFor({ timeout: 30000 });
  assert.equal(await page.locator("#map-style").inputValue(), "liberty", "The detailed map should start with the readable street-atlas style.");
  const buildings3d = await page.locator("#detail-map").getAttribute("data-buildings3d");
  assert.ok(["available", "unavailable"].includes(buildings3d), "3D building availability must be reported honestly.");

  await firstProviderResponse;
  await page.locator("#map-load-ixps").click();
  await page.locator("#map-status").filter({ hasText: "active IXP locations loaded from Packet Clearing House" }).waitFor({ timeout: 60000 });
  const ixpCount = Number(await page.locator("#map-layer-ixps").getAttribute("data-count"));
  assert.ok(ixpCount > 0, "The live Packet Clearing House directory should provide valid active IXP coordinates.");
  await page.locator("#map-layer-ixps").uncheck();
  await page.locator("#map-layer-ixps").check();
  const initialProviderResponses = providerResponses.filter((item) => item.status >= 200 && item.status < 300);
  assert.ok(initialProviderResponses.length >= 2, "Expected successful live OpenFreeMap style/tile responses.");

  await page.locator("#map-cincinnati").click();
  await page.waitForFunction(() => {
    const text = document.querySelector("#map-coordinates")?.textContent || "";
    const match = text.match(/zoom ([0-9.]+)/);
    return match && Number(match[1]) >= 12;
  }, null, { timeout: 30000 });


  const brightStyleResponse = page.waitForResponse((response) => response.url().includes("/styles/bright") && response.status() >= 200 && response.status() < 300, { timeout: 30000 });
  await page.locator("#map-style").selectOption("bright");
  await brightStyleResponse;
  await page.waitForFunction(() => document.querySelector("#detail-map")?.dataset.style === "bright", null, { timeout: 30000 });
  await page.waitForFunction(() => {
    const text = document.querySelector("#map-coordinates")?.textContent || "";
    const match = text.match(/zoom ([0-9.]+)/);
    return match && Number(match[1]) >= 12;
  }, null, { timeout: 30000 });

  assert.deepEqual(pageErrors, [], "Live map must not throw browser runtime errors.");
  assert.ok(providerResponses.some((item) => item.status >= 200 && item.status < 300), "At least one live OpenFreeMap response must succeed.");
  console.log("Live WorldTrace map smoke passed: real OpenFreeMap styles/tiles, Cincinnati navigation, and the production CSP.");
  console.log("Successful OpenFreeMap responses: " + providerResponses.filter((item) => item.status >= 200 && item.status < 300).length);
  console.log("3D building source availability: " + buildings3d);
  console.log("Live Packet Clearing House IXP locations: " + ixpCount);
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
