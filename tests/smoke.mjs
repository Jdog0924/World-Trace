import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const html = await readFile(new URL("index.html", root), "utf8");
const css = await readFile(new URL("styles.css", root), "utf8");
const js = await readFile(new URL("app.js", root), "utf8");
const land = JSON.parse(await readFile(new URL("data/land-110m.json", root), "utf8"));
const vercel = JSON.parse(await readFile(new URL("vercel.json", root), "utf8"));

assert.match(html, /name="description"/);
assert.match(html, /property="og:image"/);
assert.match(html, /rel="icon"/);
assert.match(html, /href="\/styles\.css"/);
assert.match(html, /src="\/app\.js"/);
assert.doesNotMatch(html, /<script\s*>|<style/);
assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(ids.length, new Set(ids).size, "Static IDs must be unique");
assert.doesNotThrow(() => new Function(js), "App JavaScript must parse");

for (const name of ["geometry","validateDataset","handleImport","exportDataset","drawLand","drawImported","nearestImported"]) {
  assert.ok(js.includes("function " + name), name);
}
assert.match(js, /addEventListener\("keydown"/);
assert.match(js, /addEventListener\("pointerdown"/);
assert.match(js, /credentials:"same-origin"/);
assert.match(js, /worldtrace:import:v1/);
assert.match(js, /2\*1024\*1024/);
assert.match(js, /12000/);
assert.match(js, /features.length>300/);
assert.doesNotMatch(js, /XMLHttpRequest|WebSocket|\beval\s*\(/);
assert.doesNotMatch(js, /fetch\(["']https?:\/\/(?!api\.worldbank\.org|overpass-api\.de|www\.pch\.net)/, "Only approved public data hosts may be fetched.");

for (const id of ["import-file","import-source","import-license","copy-coordinates","copy-view"]) {
  assert.match(html, new RegExp('id="' + id + '"'));
}
for (const id of ["cables","landing","centers","exchanges","other"]) {
  assert.match(html, new RegExp('id="' + id + '" type="checkbox" checked'));
}
assert.match(css, /prefers-reduced-motion/);
assert.match(css, /:focus-visible/);
assert.doesNotMatch(css, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
assert.equal(land.source, "Natural Earth 1:110m land polygons");
assert.ok(Array.isArray(land.rings) && land.rings.length > 0);
assert.match(JSON.stringify(vercel), /Content-Security-Policy/);
assert.match(JSON.stringify(vercel), /overpass-api\.de/);
assert.match(JSON.stringify(vercel), /www\.pch\.net/);
const contentSecurityPolicy = vercel.headers.find((header) => header.source === "/(.*)").headers.find((header) => header.key === "Content-Security-Policy").value;
assert.doesNotMatch(contentSecurityPolicy.match(/script-src[^;]*/)?.[0] || "", /unsafe-inline/, "Inline scripts must remain blocked.");
assert.doesNotMatch(contentSecurityPolicy.match(/style-src[^;]*/)?.[0] || "", /unsafe-inline/, "Inline stylesheets must remain blocked.");
assert.match(contentSecurityPolicy, /style-src-attr 'unsafe-inline'/, "MapLibre needs inline style attributes for its WebGL canvas.");
assert.match(JSON.stringify(vercel), /connect-src 'self' https:\/\/api\.worldbank\.org https:\/\/overpass-api\.de/);
assert.match(contentSecurityPolicy, /https:\/\/www\.pch\.net/);

const privacy = await readFile(new URL("privacy.html", root), "utf8");
const storageNotice = await readFile(new URL("cookie-policy.html", root), "utf8");
assert.match(privacy, /api\.worldbank\.org/);
assert.match(privacy, /IP address/);
assert.match(privacy, /overpass-api\.de/);
assert.match(privacy, /pch\.net/);
assert.match(storageNotice, /OpenStreetMap cable data/);
assert.match(storageNotice, /held in memory/);
assert.match(storageNotice, /pch\.net/);

for (const path of ["privacy.html","terms.html","cookie-policy.html","favicon.svg","og-image.svg","data/README.md"]) {
  const content = await readFile(new URL(path, root), "utf8");
  assert.ok(content.length > 20, path + " must exist");
}

assert.match(html, /id="metric-select"/);
assert.match(html, /id="country-dots"/);
assert.match(js, /function loadCountryMetrics/);
assert.match(js, /addEventListener\("click",loadCountryMetrics/);
const startup = js.slice(js.lastIndexOf("state.dataset="));
assert.doesNotMatch(startup, /loadCountryMetrics\(\)/, "World Bank requests must require an explicit user action.");
assert.match(js, /function drawCountryDots/);
assert.match(js, /function loadOSMCables/);
assert.match(js, /overpass-api\.de\/api\/interpreter/);
assert.match(html, /id="load-osm-cables"/);
assert.match(html, /id="osm-cables"/);
assert.match(js, /api\.worldbank\.org/);
assert.match(js, /credentials:"omit"/);
assert.match(js, /There is no single globally comparable race or ethnicity dataset/);
assert.match(js, /Pew Research Center publishes estimates/);

console.log("WorldTrace source checks passed.");

const mapExplorer = await readFile(new URL("map-explorer.js", root), "utf8");
assert.match(html, /id="detail-map"/);
assert.match(html, /id="map-cincinnati"/);
assert.match(html, /id="map-search"/);
assert.match(mapExplorer, /maxZoom:\s*22/);
assert.match(mapExplorer, /projection:\s*"globe"/);
assert.match(mapExplorer, /nominatim\.openstreetmap\.org/);
assert.match(mapExplorer, /worldtrace-3d-buildings/);
assert.match(mapExplorer, /worldtrace-osm-cables/);
assert.match(mapExplorer, /worldtrace:osm-cables-loaded/);
assert.match(mapExplorer, /worldtrace-pch-ixps/);
assert.match(mapExplorer, /www\.pch\.net/);
assert.match(mapExplorer, /openDetailedMap\(\);/);
assert.match(html, /class="globe-stage"/);
assert.match(mapExplorer, /if \(ready\) \{\s*showMap\(\)/);
assert.match(mapExplorer, /Retry atlas/);
assert.match(html, /id="map-load-ixps"/);
assert.match(html, /id="map-layer-ixps"/);
assert.match(html, /id="map-load-cables"/);
assert.match(html, /id="map-layer-cables"/);
assert.match(js, /worldtrace:osm-cables-loaded/);
assert.match(JSON.stringify(vercel), /openfreemap/);
assert.match(JSON.stringify(vercel), /worker-src 'self' blob:/);
